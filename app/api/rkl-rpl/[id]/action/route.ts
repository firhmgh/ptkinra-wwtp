import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  RklError,
  canApproveAsKetua,
  canManageSidang,
  canReview,
  clientIp,
  db,
  getSubmission,
  insertDocument,
  insertInvitationDocument,
  listDocuments,
  listInvitationDocuments,
  logEvent,
  sanitizeFilename,
  verifyUploadedPdf,
} from "@/lib/server/rkl-repo";

function fail(e: unknown) {
  const err = e instanceof RklError ? e : new RklError(500, "Terjadi kesalahan pada server.");
  return NextResponse.json({ status: false, message: err.message }, { status: err.status });
}

/**
 * Aksi alur 2 tingkat persetujuan RKL-RPL:
 *  - withdraw       : Tenant menarik pengajuan sebelum diklaim Reviewer (tanpa hapus permanen)
 *  - replace_file   : Tenant mengganti berkas PDF sebelum diklaim Reviewer (versi baru, riwayat tetap tersimpan)
 *  - claim          : Reviewer mengambil & mengunci berkas (atomic)
 *  - accept         : Reviewer menyatakan Diterima → diteruskan ke antrean Ketua Tim (menunggu_ketua_tim)
 *  - return         : Reviewer menyatakan Dikembalikan ke Tenant (wajib catatan)
 *  - reupload       : Tenant mengunggah revisi PDF (maks 50 MB) → kembali ke Reviewer asal
 *  - ketua_approve  : Ketua Tim menyetujui → Menunggu Undangan Sidang (disetujui, SoD ketat)
 *  - ketua_return   : Ketua Tim mengembalikan untuk tindak lanjut (wajib catatan, SoD ketat)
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
    const statusBefore = sub.status;

    const guardedUpdate = async (
      expectedStatuses: string[],
      patch: Record<string, unknown>,
      extra?: (q: any) => any
    ) => {
      let q = sb
        .from("wwtp_rkl_submissions")
        .update({ ...patch, updated_at: now })
        .eq("id", sub.id)
        .in("status", expectedStatuses);
      if (extra) q = extra(q);
      const { data, error } = await q.select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new RklError(409, "Status pengajuan telah berubah. Muat ulang halaman lalu coba lagi.");
      }
    };

    const insertNote = async (
      stageType: "verifikasi_admin" | "review_ketua",
      decision: string,
      fallbackDecision: string,
      noteText: string,
      docRef?: { id: string; original_filename: string; version_number: number }
    ) => {
      const payload = {
        submission_id: sub.id,
        revision_round: sub.revision_round,
        stage_type: stageType,
        decision,
        checklist_snapshot: docRef
          ? [{ item: "dokumen_diperiksa", status: "ada", note: `${docRef.original_filename} (v${docRef.version_number}) · ID ${docRef.id}` }]
          : [],
        note_text: noteText.length >= 10 ? noteText : "Dokumen telah diperiksa dan dinyatakan sesuai.",
        reviewer_user_id: session.id,
        reviewer_name_snapshot: session.full_name,
        reviewer_nik_snapshot: session.nik_sap || null,
      };
      let { error } = await sb.from("wwtp_rkl_review_notes").insert(payload);
      if (error && error.code === "23514") {
        const retry = await sb.from("wwtp_rkl_review_notes").insert({ ...payload, decision: fallbackDecision });
        error = retry.error;
      }
      if (error) throw new RklError(500, `Gagal menyimpan catatan: ${error.message}`);
    };

    if (action === "edit_title") {
      if (session.role !== "tenant" || session.tenant_id !== sub.tenant_id) {
        throw new RklError(403, "Hanya akun Tenant pemilik pengajuan yang dapat mengubah judul kegiatan.");
      }
      const canEditNow =
        (sub.status === "menunggu_reviewer" && !sub.locked_by_user_id) ||
        sub.status === "perlu_perbaikan";
      if (!canEditNow) {
        throw new RklError(
          409,
          "Judul kegiatan terkunci selama proses pemeriksaan dan hanya dapat diubah sebelum diklaim atau saat dikembalikan."
        );
      }
      const nextTitle = String(body.project_title || "").trim();
      if (nextTitle.length < 8) {
        throw new RklError(400, "Judul kegiatan minimal 8 karakter.");
      }
      if (sub.status === "menunggu_reviewer") {
        await guardedUpdate(
          ["menunggu_reviewer"],
          { project_title: nextTitle },
          (q) => q.is("locked_by_user_id", null)
        );
      } else {
        await guardedUpdate(["perlu_perbaikan"], { project_title: nextTitle });
      }
      // Perubahan judul biasa tidak menambah entri kronologi proses.
    } else if (action === "withdraw") {
      if (session.role !== "tenant" || session.tenant_id !== sub.tenant_id) {
        throw new RklError(403, "Hanya Tenant pemilik pengajuan yang dapat menarik pengajuan.");
      }
      if (sub.status !== "menunggu_reviewer" || sub.locked_by_user_id) {
        throw new RklError(409, "Pengajuan sudah diklaim Reviewer dan tidak dapat ditarik.");
      }
      const reason = String(body.note || "").trim();
      let finalStatus = "ditarik";
      try {
        await guardedUpdate(
          ["menunggu_reviewer"],
          { status: "ditarik", rejection_reason: reason || "Ditarik oleh Tenant sebelum pemeriksaan." },
          (q) => q.is("locked_by_user_id", null)
        );
      } catch (e: any) {
        if (e?.code === "23514") {
          finalStatus = "ditolak";
          await guardedUpdate(
            ["menunggu_reviewer"],
            { status: "ditolak", rejection_reason: reason || "Ditarik oleh Tenant sebelum pemeriksaan." },
            (q) => q.is("locked_by_user_id", null)
          );
        } else {
          throw e instanceof RklError ? e : new RklError(500, e?.message || "Gagal menarik pengajuan.");
        }
      }
      await logEvent(
        session,
        sub.id,
        "RKL_WITHDRAW",
        { note: reason || "Ditarik oleh Tenant sebelum pemeriksaan.", status_before: statusBefore, status_after: finalStatus },
        ip
      );
    } else if (action === "replace_file") {
      if (session.role !== "tenant" || session.tenant_id !== sub.tenant_id) {
        throw new RklError(403, "Hanya Tenant pemilik pengajuan yang dapat mengganti dokumen.");
      }
      if (sub.status !== "menunggu_reviewer" || sub.locked_by_user_id) {
        throw new RklError(409, "Dokumen sudah diklaim Reviewer dan tidak dapat diganti.");
      }
      const objectPath = String(body.object_path || "");
      const filename = sanitizeFilename(body.filename);
      const { size } = await verifyUploadedPdf(session, objectPath);
      const docs = await listDocuments(sub.id);
      const version = (docs[docs.length - 1]?.version_number || 0) + 1;
      await insertDocument(session, sub.id, version, objectPath, filename, size);
      await logEvent(
        session,
        sub.id,
        "RKL_REPLACE_FILE",
        { filename, version, size, status_before: statusBefore, status_after: statusBefore },
        ip
      );
    } else if (action === "claim") {
      if (!canReview(session)) throw new RklError(403, "Anda tidak berwenang memeriksa dokumen.");
      await guardedUpdate(
        ["menunggu_reviewer"],
        { status: "sedang_diperiksa", locked_by_user_id: session.id, locked_at: now, current_step_number: 6, progress_percent: 35 },
        (q) => q.is("locked_by_user_id", null)
      );
      await logEvent(
        session,
        sub.id,
        "RKL_CLAIM",
        { status_before: statusBefore, status_after: "sedang_diperiksa" },
        ip
      );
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

      if (action === "accept") {
        // Reviewer Diterima → WAJIB masuk antrean persetujuan Ketua Tim (menunggu_ketua_tim), tidak boleh langsung selesai!
        await guardedUpdate(
          ["sedang_diperiksa", "revisi_dikirim"],
          {
            status: "menunggu_ketua_tim",
            admin_verified_by_user_id: session.id,
            admin_verified_at: now,
            current_step_number: 15,
            progress_percent: 75,
          },
          (q) => q.eq("locked_by_user_id", session.id)
        );
        await insertNote("verifikasi_admin", "diterima", "lengkap_benar", note || "Dokumen dinyatakan sesuai dan diteruskan ke Ketua Tim.", latest);
        await logEvent(
          session,
          sub.id,
          "RKL_REVIEWER_ACCEPT",
          {
            note: note || "Dokumen dinyatakan sesuai dan diteruskan ke Ketua Tim.",
            version: latest?.version_number ?? null,
            filename: latest?.original_filename ?? null,
            status_before: statusBefore,
            status_after: "menunggu_ketua_tim",
          },
          ip
        );
      } else {
        await guardedUpdate(
          ["sedang_diperiksa", "revisi_dikirim"],
          { status: "perlu_perbaikan", current_step_number: 10, progress_percent: 45 },
          (q) => q.eq("locked_by_user_id", session.id)
        );
        await insertNote("verifikasi_admin", "dikembalikan", "kembalikan_revisi", note, latest);
        await logEvent(
          session,
          sub.id,
          "RKL_RETURN",
          {
            note,
            version: latest?.version_number ?? null,
            filename: latest?.original_filename ?? null,
            status_before: statusBefore,
            status_after: "perlu_perbaikan",
          },
          ip
        );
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
        progress_percent: 55,
      });
      await insertDocument(session, sub.id, version, objectPath, filename, size);
      await logEvent(
        session,
        sub.id,
        "RKL_REUPLOAD",
        { filename, version, size, status_before: statusBefore, status_after: "revisi_dikirim" },
        ip
      );
    } else if (action === "ketua_approve" || action === "ketua_return") {
      if (!canApproveAsKetua(session, sub.locked_by_user_id)) {
        throw new RklError(
          403,
          "Hanya Ketua Tim yang berwenang memberi persetujuan akhir, dan tidak boleh menyetujui hasil pemeriksaannya sendiri."
        );
      }
      if (sub.status !== "menunggu_ketua_tim") {
        throw new RklError(409, "Pengajuan tidak berada pada tahap Menunggu Persetujuan Ketua Tim.");
      }
      const note = String(body.note || "").trim();
      if (action === "ketua_return" && note.length < 10) {
        throw new RklError(400, "Catatan tindak lanjut wajib diisi (minimal 10 karakter).");
      }
      const docs = await listDocuments(sub.id);
      const latest = docs[docs.length - 1];

      if (action === "ketua_approve") {
        await guardedUpdate(["menunggu_ketua_tim"], {
          status: "disetujui",
          ketua_approved_by_user_id: session.id,
          ketua_approved_at: now,
          current_step_number: 16,
          progress_percent: 85,
        });
        await insertNote(
          "review_ketua",
          "setujui_ketua",
          "setujui_ketua",
          note || "Disetujui oleh Ketua Tim. Status dilanjutkan ke Menunggu Jadwal Sidang.",
          latest
        );
        await logEvent(
          session,
          sub.id,
          "RKL_KETUA_APPROVE",
          {
            note: note || "Disetujui oleh Ketua Tim. Status dilanjutkan ke Menunggu Jadwal Sidang.",
            version: latest?.version_number ?? null,
            filename: latest?.original_filename ?? null,
            status_before: statusBefore,
            status_after: "disetujui",
          },
          ip
        );
      } else {
        await guardedUpdate(["menunggu_ketua_tim"], {
          status: "perlu_perbaikan",
          current_step_number: 10,
          progress_percent: 45,
        });
        await insertNote("review_ketua", "kembalikan_ke_reviewer", "kembalikan_ke_reviewer", note, latest);
        await logEvent(
          session,
          sub.id,
          "RKL_KETUA_RETURN",
          {
            note,
            version: latest?.version_number ?? null,
            filename: latest?.original_filename ?? null,
            status_before: statusBefore,
            status_after: "perlu_perbaikan",
          },
          ip
        );
      }
    } else if (action === "schedule_sidang") {
      if (!canManageSidang(session)) {
        throw new RklError(403, "Hanya akun KINRA yang berwenang yang dapat menetapkan atau memperbarui jadwal sidang.");
      }
      if (sub.status !== "disetujui") {
        throw new RklError(409, "Jadwal sidang hanya dapat ditetapkan setelah Ketua Tim menyetujui dokumen.");
      }
      const sidangDate = String(body.sidang_date || "").trim();
      const sidangTime = String(body.sidang_time || "").trim();
      const sidangLocation = String(body.sidang_location || "").trim();
      const sidangNotes = String(body.sidang_notes || "").trim() || null;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(sidangDate)) {
        throw new RklError(400, "Tanggal sidang wajib diisi dengan format yang valid.");
      }
      if (!/^\d{2}:\d{2}$/.test(sidangTime)) {
        throw new RklError(400, "Jam sidang wajib diisi (format JJ:MM).");
      }
      if (sidangLocation.length < 3) {
        throw new RklError(400, "Lokasi sidang wajib diisi (minimal 3 karakter).");
      }

      const isUpdate = Boolean(sub.sidang_date);
      await guardedUpdate(["disetujui"], {
        sidang_date: sidangDate,
        sidang_time: sidangTime,
        sidang_location: sidangLocation,
        sidang_notes: sidangNotes,
        sidang_scheduled_by_user_id: session.id,
        sidang_scheduled_at: now,
        current_step_number: 17,
        progress_percent: sub.sidang_invitation_sent_at ? 100 : 92,
      });

      const summary = `Tanggal: ${sidangDate}, Jam: ${sidangTime} WIB, Lokasi: ${sidangLocation}${sidangNotes ? ` · Catatan: ${sidangNotes}` : ""}`;
      await logEvent(
        session,
        sub.id,
        isUpdate ? "RKL_SIDANG_RESCHEDULE" : "RKL_SIDANG_SCHEDULE",
        {
          note: summary,
          sidang_date: sidangDate,
          sidang_time: sidangTime,
          sidang_location: sidangLocation,
          status_before: statusBefore,
          status_after: "disetujui",
        },
        ip
      );
    } else if (action === "issue_invitation") {
      if (!canManageSidang(session)) {
        throw new RklError(403, "Hanya akun KINRA yang berwenang yang dapat menerbitkan surat undangan sidang.");
      }
      if (sub.status !== "disetujui") {
        throw new RklError(409, "Surat undangan sidang hanya dapat dibuat setelah Ketua Tim menyetujui dokumen.");
      }
      if (!sub.sidang_date || !sub.sidang_time || !sub.sidang_location) {
        throw new RklError(409, "Tetapkan tanggal, jam, dan lokasi sidang terlebih dahulu sebelum membuat surat undangan.");
      }

      const invNumber = String(body.invitation_number || "").trim();
      const invSubject = String(body.invitation_subject || "").trim();
      const invNote = String(body.invitation_note || "").trim() || null;
      const attachments = Array.isArray(body.attachments)
        ? (body.attachments as Array<{ object_path?: string; filename?: string; category?: string }>)
        : [];

      if (invNumber.length < 3) {
        throw new RklError(400, "Nomor surat undangan wajib diisi (minimal 3 karakter).");
      }
      if (invSubject.length < 5) {
        throw new RklError(400, "Perihal surat undangan wajib diisi (minimal 5 karakter).");
      }

      const existingInvDocs = await listInvitationDocuments(sub.id);
      let nextVersion = existingInvDocs.length + 1;
      const savedFilenames: string[] = [];

      for (const att of attachments) {
        const objPath = String(att.object_path || "");
        if (!objPath) continue;
        const fname = sanitizeFilename(att.filename || "lampiran-undangan.pdf");
        const { size } = await verifyUploadedPdf(session, objPath, "invitations");
        const category =
          att.category === "surat_undangan_sidang" ? "surat_undangan_sidang" : "lampiran_undangan_sidang";
        await insertInvitationDocument(session, sub.id, sub.tenant_id, nextVersion++, objPath, fname, size, category);
        savedFilenames.push(fname);
      }

      await guardedUpdate(["disetujui"], {
        sidang_invitation_number: invNumber,
        sidang_invitation_subject: invSubject,
        sidang_invitation_note: invNote,
        sidang_invitation_sent_at: now,
        sidang_invitation_by_user_id: session.id,
        completed_at: now,
        sla_status: "selesai",
        current_step_number: 19,
        progress_percent: 100,
      });

      const invSummary = `No. Surat: ${invNumber} · Perihal: ${invSubject}${savedFilenames.length ? ` · Lampiran: ${savedFilenames.join(", ")}` : ""}`;
      await logEvent(
        session,
        sub.id,
        "RKL_SIDANG_INVITATION",
        {
          note: invSummary,
          filename: savedFilenames[0] ?? null,
          status_before: statusBefore,
          status_after: "disetujui",
        },
        ip
      );
    } else {
      throw new RklError(400, "Aksi tidak dikenali.");
    }

    return NextResponse.json({ status: true, data: await getSubmission(sub.id, session) });
  } catch (e) {
    return fail(e);
  }
}
