import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  RklError,
  canReview,
  clientIp,
  db,
  getSubmission,
  insertDocument,
  listDocuments,
  logEvent,
  sanitizeFilename,
  verifyUploadedPdf,
} from "@/lib/server/rkl-repo";
import { RKL_DECISION } from "@/lib/rkl-ui";

function fail(e: unknown) {
  const err = e instanceof RklError ? e : new RklError(500, "Terjadi kesalahan pada server.");
  return NextResponse.json({ status: false, message: err.message }, { status: err.status });
}

/**
 * Aksi alur sederhana:
 *  - claim    : Reviewer mengambil berkas dari antrean (atomic, hanya jika belum dikunci)
 *  - accept   : Reviewer pengunci menyatakan "Diterima"
 *  - return   : Reviewer pengunci menyatakan "Dikembalikan" (wajib catatan)
 *  - reupload : Tenant pemilik mengunggah ulang setelah dikembalikan → kembali ke reviewer yang sama
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const action = String(body.action || "");
    const sub = await getSubmission(params.id, session);
    const sb = db();
    const ip = clientIp(request);
    const now = new Date().toISOString();

    const guardedUpdate = async (expectedStatuses: string[], patch: Record<string, unknown>, extra?: (q: any) => any) => {
      let q = sb.from("wwtp_rkl_submissions").update({ ...patch, updated_at: now }).eq("id", sub.id).in("status", expectedStatuses);
      if (extra) q = extra(q);
      const { data, error } = await q.select("id");
      if (error) throw new RklError(500, error.message);
      if (!data || data.length === 0) {
        throw new RklError(409, "Status pengajuan telah berubah. Muat ulang halaman lalu coba lagi.");
      }
    };

    if (action === "claim") {
      if (!canReview(session)) throw new RklError(403, "Anda tidak berwenang memeriksa dokumen.");
      await guardedUpdate(
        ["menunggu_reviewer"],
        { status: "sedang_diperiksa", locked_by_user_id: session.id, locked_at: now, current_step_number: 6, progress_percent: 50 },
        (q) => q.is("locked_by_user_id", null)
      );
      await logEvent(session, sub.id, "RKL_CLAIM", { status: "sedang_diperiksa" }, ip);
    } else if (action === "accept" || action === "return") {
      if (!canReview(session)) throw new RklError(403, "Anda tidak berwenang memeriksa dokumen.");
      if (sub.locked_by_user_id !== session.id) {
        throw new RklError(403, "Hanya reviewer yang sedang memeriksa berkas ini yang dapat memberi keputusan.");
      }
      const note = String(body.note || "").trim();
      if (action === "return" && note.length < 10) {
        throw new RklError(400, "Catatan alasan pengembalian wajib diisi (minimal 10 karakter).");
      }
      const docs = await listDocuments(sub.id);
      const latest = docs[docs.length - 1];
      if (!latest) throw new RklError(409, "Pengajuan belum memiliki dokumen untuk diperiksa.");

      const decision = action === "accept" ? RKL_DECISION.accept : RKL_DECISION.return;
      const nextStatus = action === "accept" ? "disetujui" : "perlu_perbaikan";
      const prevStatus = sub.status;

      // 1) Ubah status secara atomik (hanya jika masih dipegang reviewer ini & status belum berubah)
      await guardedUpdate(
        ["sedang_diperiksa", "revisi_dikirim"],
        action === "accept"
          ? { status: nextStatus, admin_verified_by_user_id: session.id, admin_verified_at: now, completed_at: now, sla_status: "selesai", current_step_number: 9, progress_percent: 100 }
          : { status: nextStatus, current_step_number: 10, progress_percent: 50 },
        (q) => q.eq("locked_by_user_id", session.id)
      );

      // 2) Simpan catatan keputusan (immutable) + kronologi. Jika gagal, kembalikan status agar tidak ada keputusan tanpa catatan.
      try {
        const { error: noteErr } = await sb.from("wwtp_rkl_review_notes").insert({
          submission_id: sub.id,
          revision_round: sub.revision_round,
          stage_type: "verifikasi_admin",
          decision,
          checklist_snapshot: [
            { document_id: latest.id, version: latest.version_number, filename: latest.original_filename },
          ],
          note_text: note.length >= 10 ? note : "Dokumen dinyatakan sesuai.",
          reviewer_user_id: session.id,
          reviewer_name_snapshot: session.full_name,
          reviewer_nik_snapshot: session.nik_sap || null,
        });
        if (noteErr) throw new RklError(500, `Gagal menyimpan catatan pemeriksaan: ${noteErr.message}`);

        await logEvent(
          session,
          sub.id,
          action === "accept" ? "RKL_ACCEPT" : "RKL_RETURN",
          {
            decision,
            note: note || null,
            document_id: latest.id,
            version: latest.version_number,
            filename: latest.original_filename,
            status: nextStatus,
          },
          ip
        );
      } catch (err) {
        await sb
          .from("wwtp_rkl_submissions")
          .update({
            status: prevStatus,
            admin_verified_by_user_id: null,
            admin_verified_at: null,
            completed_at: null,
            sla_status: "aman",
            current_step_number: 6,
            progress_percent: 50,
            updated_at: new Date().toISOString(),
          })
          .eq("id", sub.id)
          .eq("status", nextStatus);
        throw err;
      }
    } else if (action === "reupload") {
      if (session.role !== "tenant" || session.tenant_id !== sub.tenant_id) {
        throw new RklError(403, "Hanya Tenant pemilik pengajuan yang dapat mengunggah ulang.");
      }
      if (sub.status !== "perlu_perbaikan") throw new RklError(409, "Pengajuan tidak sedang dikembalikan.");
      const objectPath = String(body.object_path || "");
      const filename = sanitizeFilename(body.filename);
      const { size } = await verifyUploadedPdf(session, objectPath);
      const docs = await listDocuments(sub.id);
      const version = (docs[docs.length - 1]?.version_number || 0) + 1;

      await guardedUpdate(["perlu_perbaikan"], {
        status: "revisi_dikirim",
        revision_round: sub.revision_round + 1,
        current_step_number: 12,
        progress_percent: 50,
      });
      await insertDocument(session, sub.id, version, objectPath, filename, size);
      await logEvent(session, sub.id, "RKL_REUPLOAD", { filename, version, size, status: "revisi_dikirim" }, ip);
    } else {
      throw new RklError(400, "Aksi tidak dikenali.");
    }

    return NextResponse.json({ status: true, data: await getSubmission(sub.id, session) });
  } catch (e) {
    return fail(e);
  }
}
