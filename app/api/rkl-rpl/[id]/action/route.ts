import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessTenantRecord, canApproveKetuaSoD, hasPermission } from "@/lib/auth/rbac";
import { appendAuditLog, getDemoStore, newId } from "@/lib/server/demo-store";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  }

  const store = getDemoStore();
  const sub = store.submissions.find((s) => s.id === params.id);
  if (!sub) {
    return NextResponse.json({ status: false, message: "Pengajuan tidak ditemukan." }, { status: 404 });
  }
  if (!canAccessTenantRecord(session, sub.tenant_id)) {
    return NextResponse.json({ status: false, message: "Akses ditolak (isolasi tenant)." }, { status: 403 });
  }

  const body = await request.json();
  const action = String(body.action || "");
  const note = String(body.note || "").trim();
  const now = new Date().toISOString();
  const before = { status: sub.status, current_step_number: sub.current_step_number, locked_by_user_id: sub.locked_by_user_id };

  // 1. Atomic Claim & Lock
  if (action === "claim") {
    if (!hasPermission(session, "rkl:claim_lock")) {
      return NextResponse.json({ status: false, message: "Anda tidak memiliki izin klaim keranjang." }, { status: 403 });
    }
    if (sub.status !== "menunggu_reviewer" || sub.locked_by_user_id !== null) {
      return NextResponse.json(
        { status: false, message: `Berkas ini sudah dikunci oleh ${sub.locked_by_name || "reviewer lain"}.` },
        { status: 409 }
      );
    }
    sub.locked_by_user_id = session.id;
    sub.locked_by_name = session.full_name;
    sub.locked_by_nik = session.nik_sap;
    sub.locked_at = now;
    sub.status = "sedang_diperiksa";
    sub.current_step_number = Math.max(sub.current_step_number, 6);
    sub.progress_percent = Math.max(sub.progress_percent, 18);
    sub.current_stage_started_at = now;

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_CLAIM_LOCK",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, locked_by_user_id: sub.locked_by_user_id },
    });
    return NextResponse.json({ status: true, message: "Berkas berhasil diklaim dan dikunci.", data: sub });
  }

  // 2. Kembalikan ke Tenant (Wajib catatan >= 20 karakter)
  if (action === "return_revisi") {
    if (!hasPermission(session, "rkl:verify_admin") || sub.locked_by_user_id !== session.id) {
      return NextResponse.json({ status: false, message: "Hanya reviewer pengunci berkas yang dapat mengembalikan dokumen." }, { status: 403 });
    }
    if (note.length < 20) {
      return NextResponse.json({ status: false, message: "Catatan kekurangan wajib diisi minimal 20 karakter." }, { status: 400 });
    }
    sub.status = "perlu_perbaikan";
    sub.current_step_number = 11;
    sub.progress_percent = 32;
    sub.revision_round += 1;
    sub.sla_status = "waspada";
    sub.sla_label = "Batas Perbaikan 10 Hari Kerja";

    store.reviewNotes.unshift({
      id: newId("rn"),
      submission_id: sub.id,
      revision_round: sub.revision_round,
      stage_type: "verifikasi_admin",
      decision: "kembalikan_revisi",
      checklist_snapshot: Array.isArray(body.checklist) ? body.checklist : [],
      note_text: note,
      reviewer_user_id: session.id,
      reviewer_name_snapshot: session.full_name,
      reviewer_nik_snapshot: session.nik_sap,
      created_at: now,
    });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_RETURN_REVISI",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, note },
    });
    return NextResponse.json({ status: true, message: "Berkas dikembalikan ke tenant dengan catatan resmi.", data: sub });
  }

  // 3. Tenant Unggah Revisi (otomatis kembali ke reviewer pengunci asal)
  if (action === "submit_revisi") {
    if (session.role !== "tenant" || sub.tenant_id !== session.tenant_id) {
      return NextResponse.json({ status: false, message: "Hanya tenant pemilik berkas yang dapat mengunggah revisi." }, { status: 403 });
    }
    sub.status = "revisi_dikirim";
    sub.current_step_number = 13;
    sub.progress_percent = 38;
    sub.sla_status = "aman";
    sub.sla_label = "Revisi diterima · Menunggu Reviewer Asal";

    const nextVer = store.documents.filter((d) => d.entity_id === sub.id).length + 1;
    // Cap draf lama menjadi KADALUARSA (zero-deletion)
    store.documents
      .filter((d) => d.entity_id === sub.id)
      .forEach((d) => {
        d.control_stamp = "KADALUARSA";
        d.is_active_final = false;
      });
    store.documents.unshift({
      id: newId("doc"),
      entity_type: "rkl_submission",
      entity_id: sub.id,
      tenant_id: sub.tenant_id,
      tenant_name: sub.tenant_name,
      doc_category: "dokumen_rkl_rpl",
      version_number: nextVer,
      control_stamp: "SALINAN TERKENDALI",
      is_active_final: false,
      original_filename: String(body.filename || `Revisi_RKL_v${nextVer}.pdf`),
      mime_type: "application/pdf",
      original_size_bytes: 28_100_000,
      compressed_size_bytes: null,
      sha256_checksum: "demo-sha256-rev-" + nextVer,
      storage_status: "active_supabase",
      onedrive_web_url: null,
      archived_at: null,
      uploaded_by_user_id: session.id,
      is_demo: true,
      created_at: now,
    });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_TENANT_REVISI",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, version: nextVer },
    });
    return NextResponse.json({ status: true, message: "Revisi berhasil dikirim dan otomatis diteruskan ke reviewer asal.", data: sub });
  }

  // 4. Reviewer Menyatakan Lengkap & Benar -> Naik ke Ketua Tim
  if (action === "verify_complete") {
    if (!hasPermission(session, "rkl:verify_admin") || sub.locked_by_user_id !== session.id) {
      return NextResponse.json({ status: false, message: "Hanya reviewer pengunci yang dapat menyelesaikan verifikasi." }, { status: 403 });
    }
    sub.status = "menunggu_ketua_tim";
    sub.current_step_number = 15;
    sub.progress_percent = 44;
    sub.admin_verified_by_user_id = session.id;
    sub.admin_verified_at = now;
    sub.sla_label = "Menunggu Persetujuan Ketua Tim (SoD)";

    store.reviewNotes.unshift({
      id: newId("rn"),
      submission_id: sub.id,
      revision_round: sub.revision_round,
      stage_type: "verifikasi_admin",
      decision: "lengkap_benar",
      checklist_snapshot: Array.isArray(body.checklist) ? body.checklist : [],
      note_text: note.length >= 10 ? note : "Seluruh kelengkapan administratif dinyatakan Lengkap dan Benar.",
      reviewer_user_id: session.id,
      reviewer_name_snapshot: session.full_name,
      reviewer_nik_snapshot: session.nik_sap,
      created_at: now,
    });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_VERIFY_COMPLETE",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status },
    });
    return NextResponse.json({ status: true, message: "Dinyatakan Lengkap & Benar. Berkas naik ke Ketua Tim.", data: sub });
  }

  // 5. Persetujuan Ketua Tim (Penegakan Segregation of Duty)
  if (action === "ketua_approve") {
    if (!canApproveKetuaSoD(session, sub.locked_by_user_id, sub.admin_verified_by_user_id)) {
      return NextResponse.json(
        { status: false, message: "Pelanggaran Segregation of Duty (SoD): Penyetuju Ketua Tim harus berbeda dari Reviewer pemeriksa." },
        { status: 403 }
      );
    }
    sub.ketua_approved_by_user_id = session.id;
    sub.ketua_approved_at = now;
    sub.status = "menunggu_direktur";
    sub.current_step_number = 24;
    sub.progress_percent = 71;
    sub.sla_label = "Menunggu Telaah & Keputusan Direktur (2H)";

    store.reviewNotes.unshift({
      id: newId("rn"),
      submission_id: sub.id,
      revision_round: sub.revision_round,
      stage_type: "review_ketua",
      decision: "setujui_ketua",
      checklist_snapshot: [],
      note_text: note.length >= 10 ? note : "Disetujui Ketua Tim (SoD). Dilanjutkan ke tahap Sidang & Direktur.",
      reviewer_user_id: session.id,
      reviewer_name_snapshot: session.full_name,
      reviewer_nik_snapshot: session.nik_sap,
      created_at: now,
    });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_APPROVE_KETUA",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, ketua_approved_by_user_id: session.id },
    });
    return NextResponse.json({ status: true, message: "Disetujui Ketua Tim (SoD). Berkas diteruskan ke Direktur.", data: sub });
  }

  // 6. Keputusan Direktur (Disetujui / Ditolak)
  if (action === "direktur_approve" || action === "direktur_reject") {
    if (!hasPermission(session, "rkl:decide_direktur")) {
      return NextResponse.json({ status: false, message: "Hanya Manajemen/Direktur yang berwenang menerbitkan keputusan." }, { status: 403 });
    }
    sub.director_decided_by_user_id = session.id;
    sub.director_decided_at = now;
    if (action === "direktur_approve") {
      sub.status = "disetujui";
      sub.current_step_number = 31;
      sub.progress_percent = 91;
      sub.sla_status = "selesai";
      sub.sla_label = "Disetujui Direktur";
      sub.director_decision_number = `DEMO/KINRA-DIR/SK-PLK/XII/2026/${sub.register_number.slice(-3)}`;
    } else {
      if (note.length < 15) {
        return NextResponse.json({ status: false, message: "Alasan penolakan minimal 15 karakter." }, { status: 400 });
      }
      sub.status = "ditolak";
      sub.rejection_reason = note;
      sub.sla_status = "batal";
      sub.sla_label = "Ditolak Direktur";
    }

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: action === "direktur_approve" ? "RKL_DIRECTOR_APPROVE" : "RKL_DIRECTOR_REJECT",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, decision_number: sub.director_decision_number },
    });
    return NextResponse.json({ status: true, message: "Keputusan Direktur berhasil dicatat.", data: sub });
  }

  // 7. Unlock Darurat (Ketua Tim / Superadmin IT)
  if (action === "unlock_emergency") {
    if (!hasPermission(session, "rkl:unlock_emergency")) {
      return NextResponse.json({ status: false, message: "Tidak memiliki kewenangan unlock darurat." }, { status: 403 });
    }
    if (note.length < 15) {
      return NextResponse.json({ status: false, message: "Alasan unlock darurat wajib diisi minimal 15 karakter." }, { status: 400 });
    }
    sub.locked_by_user_id = null;
    sub.locked_by_name = null;
    sub.locked_by_nik = null;
    sub.locked_at = null;
    sub.status = "menunggu_reviewer";

    store.reviewNotes.unshift({
      id: newId("rn"),
      submission_id: sub.id,
      revision_round: sub.revision_round,
      stage_type: "unlock_darurat",
      decision: "unlock_alih_tugas",
      checklist_snapshot: [],
      note_text: note,
      reviewer_user_id: session.id,
      reviewer_name_snapshot: session.full_name,
      reviewer_nik_snapshot: session.nik_sap,
      created_at: now,
    });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_EMERGENCY_UNLOCK",
      entity_type: "wwtp_rkl_submissions",
      entity_id: sub.id,
      before_data: before,
      after_data: { status: sub.status, reason: note },
    });
    return NextResponse.json({ status: true, message: "Kunci berkas dilepas kembali ke Keranjang Review.", data: sub });
  }

  return NextResponse.json({ status: false, message: "Aksi tidak dikenal." }, { status: 400 });
}
