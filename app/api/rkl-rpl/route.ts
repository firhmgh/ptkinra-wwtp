import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  RklError,
  clientIp,
  db,
  getSubmission,
  insertDocument,
  listSubmissions,
  logEvent,
  sanitizeFilename,
  verifyUploadedPdf,
} from "@/lib/server/rkl-repo";

function fail(e: unknown) {
  const err = e instanceof RklError ? e : new RklError(500, "Terjadi kesalahan pada server.");
  return NextResponse.json({ status: false, message: err.message }, { status: err.status });
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ status: true, data: await listSubmissions(session) });
  } catch (e) {
    return fail(e);
  }
}

/** Tenant mengajukan RKL-RPL baru dengan berkas PDF yang sudah diunggah ke storage privat. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  if (session.role !== "tenant" || !session.tenant_id) {
    return NextResponse.json({ status: false, message: "Hanya Tenant yang dapat mengajukan RKL-RPL." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const projectTitle = String(body.project_title || "").trim();
    const submissionType = ["baru", "perubahan", "perpanjangan"].includes(body.submission_type)
      ? body.submission_type
      : "baru";
    const objectPath = String(body.object_path || "");
    const filename = sanitizeFilename(body.filename);
    if (projectTitle.length < 8) throw new RklError(400, "Judul kegiatan minimal 8 karakter.");

    const { size } = await verifyUploadedPdf(session, objectPath);
    const sb = db();
    const year = new Date().getFullYear();

    let created: { id: string; register_number: string } | null = null;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      const { count } = await sb
        .from("wwtp_rkl_submissions")
        .select("id", { count: "exact", head: true })
        .like("register_number", `RKL-${year}-%`);
      const seq = String((count || 0) + 1 + attempt).padStart(4, "0");
      const { data, error } = await sb
        .from("wwtp_rkl_submissions")
        .insert({
          register_number: `RKL-${year}-${seq}`,
          tenant_id: session.tenant_id,
          submission_type: submissionType,
          project_title: projectTitle,
          current_step_number: 1,
          progress_percent: 0,
          status: "menunggu_reviewer",
          revision_round: 0,
          created_by_user_id: session.id,
        })
        .select("id, register_number")
        .single();
      if (!error) created = data;
      else if (error.code !== "23505") throw new RklError(500, `Gagal membuat pengajuan: ${error.message}`);
    }
    if (!created) throw new RklError(500, "Gagal membuat nomor register, silakan coba lagi.");

    await insertDocument(session, created.id, 1, objectPath, filename, size);
    await logEvent(session, created.id, "RKL_UPLOAD", { filename, version: 1, size, status: "menunggu_reviewer" }, clientIp(request));

    return NextResponse.json({ status: true, data: await getSubmission(created.id, session) }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
