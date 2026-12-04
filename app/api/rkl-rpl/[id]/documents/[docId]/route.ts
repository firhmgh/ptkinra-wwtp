import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { RKL_BUCKET, RklError, db, getSubmission } from "@/lib/server/rkl-repo";

/** Unduh dokumen: validasi hak akses lalu redirect ke signed URL berumur 60 detik. */
export async function GET(_req: Request, { params }: { params: { id: string; docId: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  try {
    const sub = await getSubmission(params.id, session);
    const { data: doc, error } = await db()
      .from("wwtp_documents")
      .select("supabase_object_path, original_filename")
      .eq("id", params.docId)
      .eq("entity_type", "rkl_submission")
      .eq("entity_id", sub.id)
      .maybeSingle();
    if (error) throw new RklError(500, error.message);
    if (!doc?.supabase_object_path) throw new RklError(404, "Dokumen tidak ditemukan.");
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
