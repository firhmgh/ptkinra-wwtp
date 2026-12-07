import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSession } from "@/lib/auth/session";
import { RKL_BUCKET, RKL_MAX_BYTES, RklError, canManageSidang, db } from "@/lib/server/rkl-repo";

/** Menerbitkan signed upload URL (sekali pakai) ke bucket privat setelah validasi awal PDF ≤ 50 MB. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const purpose = String(body.purpose || "rkl_submission");
    let folder = "";
    if (purpose === "sidang_invitation") {
      if (!canManageSidang(session)) {
        return NextResponse.json(
          { status: false, message: "Hanya akun KINRA yang berwenang yang dapat mengunggah surat/lampiran undangan sidang." },
          { status: 403 }
        );
      }
      folder = "invitations";
    } else {
      if (session.role !== "tenant" || !session.tenant_id) {
        return NextResponse.json({ status: false, message: "Hanya Tenant yang dapat mengunggah dokumen." }, { status: 403 });
      }
      folder = session.tenant_id;
    }

    const filename = String(body.filename || "");
    const size = Number(body.size || 0);
    const mime = String(body.mime || "");
    if (mime !== "application/pdf" || !filename.toLowerCase().endsWith(".pdf")) {
      throw new RklError(400, "Berkas harus berformat PDF.");
    }
    if (!size || size <= 0) throw new RklError(400, "Berkas kosong.");
    if (size > RKL_MAX_BYTES) throw new RklError(400, "Ukuran berkas melebihi batas 50 MB.");

    const path = `${folder}/${randomUUID()}.pdf`;
    const { data, error } = await db().storage.from(RKL_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new RklError(500, `Gagal menyiapkan unggahan: ${error?.message}`);
    return NextResponse.json({ status: true, data: { path, token: data.token } });
  } catch (e) {
    const err = e instanceof RklError ? e : new RklError(500, "Gagal menyiapkan unggahan.");
    return NextResponse.json({ status: false, message: err.message }, { status: err.status });
  }
}
