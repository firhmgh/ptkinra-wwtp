import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { RKL_BUCKET, RklError, db, getSubmission } from "@/lib/server/rkl-repo";

/**
 * Akses dokumen RKL-RPL:
 * - Validasi sesi, role, dan kepemilikan tenant / kewenangan reviewer.
 * - ?mode=inline → stream PDF inline agar dapat dirender langsung di preview halaman.
 * - default      → redirect ke signed URL download (60 detik).
 */
export async function GET(req: Request, { params }: { params: { id: string; docId: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  try {
    const sub = await getSubmission(params.id, session);
    const { data: doc, error } = await db()
      .from("wwtp_documents")
      .select("supabase_object_path, original_filename, mime_type")
      .eq("id", params.docId)
      .in("entity_type", ["rkl_submission", "official_letter"])
      .eq("entity_id", sub.id)
      .maybeSingle();
    if (error) throw new RklError(500, error.message);
    if (!doc?.supabase_object_path) throw new RklError(404, "Dokumen tidak ditemukan.");

    const url = new URL(req.url);
    const mode = url.searchParams.get("mode");

    if (mode === "inline") {
      const { data: blob, error: dlErr } = await db().storage.from(RKL_BUCKET).download(doc.supabase_object_path);
      if (dlErr || !blob) throw new RklError(500, "Gagal memuat pratinjau PDF.");
      const arrayBuf = await blob.arrayBuffer();
      return new NextResponse(arrayBuf, {
        status: 200,
        headers: {
          "Content-Type": doc.mime_type || "application/pdf",
          "Content-Disposition": `inline; filename="${doc.original_filename.replace(/"/g, "")}"`,
          "Cache-Control": "private, max-age=60",
        },
      });
    }

    const { data: signed } = await db()
      .storage.from(RKL_BUCKET)
      .createSignedUrl(doc.supabase_object_path, 60, { download: doc.original_filename });
    if (!signed?.signedUrl) throw new RklError(500, "Gagal membuka dokumen.");
    return NextResponse.redirect(signed.signedUrl);
  } catch (e) {
    const err = e instanceof RklError ? e : new RklError(500, "Gagal membuka dokumen.");
    return NextResponse.json({ status: false, message: err.message }, { status: err.status });
  }
}
