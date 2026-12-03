import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { appendAuditLog, getDemoStore, newId } from "@/lib/server/demo-store";
import type { RklSubmission } from "@/lib/types";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  }
  const store = getDemoStore();
  const rows =
    session.role === "tenant"
      ? store.submissions.filter((s) => s.tenant_id === session.tenant_id)
      : store.submissions;

  return NextResponse.json({ status: true, data: rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ status: false, message: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "rkl:submit")) {
    return NextResponse.json(
      { status: false, message: "Hanya akun Tenant yang dapat mengajukan permohonan RKL-RPL baru." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const projectTitle = String(body.project_title || "").trim();
    const submissionType = (body.submission_type || "baru") as RklSubmission["submission_type"];
    const filename = String(body.filename || "Dokumen_RKL_RPL_v1.pdf").trim();

    if (projectTitle.length < 8) {
      return NextResponse.json(
        { status: false, message: "Judul kegiatan minimal 8 karakter." },
        { status: 400 }
      );
    }

    const store = getDemoStore();
    const tenant = store.tenants.find((t) => t.id === session.tenant_id);
    if (!tenant) {
      return NextResponse.json(
        { status: false, message: "Profil tenant tidak ditemukan." },
        { status: 404 }
      );
    }

    const seq = String(store.submissions.length + 1).padStart(4, "0");
    const now = new Date();
    const due = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
    const id = newId("sub");

    const created: RklSubmission = {
      id,
      register_number: `RKL-DEMO-2026-${seq}`,
      tenant_id: tenant.id,
      tenant_code: tenant.tenant_code,
      tenant_name: tenant.company_name,
      submission_type: submissionType,
      project_title: projectTitle,
      current_step_number: 5,
      progress_percent: 15,
      status: "menunggu_reviewer",
      revision_round: 0,
      locked_by_user_id: null,
      locked_by_name: null,
      locked_by_nik: null,
      locked_at: null,
      admin_verified_by_user_id: null,
      admin_verified_at: null,
      ketua_approved_by_user_id: null,
      ketua_approved_at: null,
      director_decided_by_user_id: null,
      director_decided_at: null,
      submitted_at: now.toISOString(),
      current_stage_started_at: now.toISOString(),
      current_stage_due_at: due.toISOString(),
      sla_baseline_days: 10,
      sla_status: "aman",
      sla_label: "SLA 5 Hari Kerja (Aman)",
      sidang_date: null,
      berita_acara_number: null,
      director_decision_number: null,
      rejection_reason: null,
      completed_at: null,
      created_by_user_id: session.id,
      is_demo: true,
    };

    store.submissions.unshift(created);
    store.documents.unshift({
      id: newId("doc"),
      entity_type: "rkl_submission",
      entity_id: id,
      tenant_id: tenant.id,
      tenant_name: tenant.company_name,
      doc_category: "dokumen_rkl_rpl",
      version_number: 1,
      control_stamp: "SALINAN TERKENDALI",
      is_active_final: false,
      original_filename: filename,
      mime_type: "application/pdf",
      original_size_bytes: 24_500_000,
      compressed_size_bytes: null,
      sha256_checksum: "demo-sha256-" + id,
      storage_status: "active_supabase",
      onedrive_web_url: null,
      archived_at: null,
      uploaded_by_user_id: session.id,
      is_demo: true,
      created_at: now.toISOString(),
    });

    // Notifikasi ke 4 reviewer
    store.users
      .filter((u) => u.is_rkl_reviewer)
      .forEach((rev) => {
        store.notifications.unshift({
          id: newId("ntf"),
          recipient_user_id: rev.id,
          category: "rkl_bucket",
          severity: "warn",
          title: "Pengajuan RKL-RPL Baru di Keranjang (OPEN)",
          body: `${created.register_number} (${tenant.short_name}) menunggu diklaim.`,
          target_href: `/rkl-rpl/${id}`,
          is_read: false,
          read_at: null,
          is_demo: true,
          created_at: now.toISOString(),
        });
      });

    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "RKL_SUBMIT",
      entity_type: "wwtp_rkl_submissions",
      entity_id: id,
      after_data: { register_number: created.register_number, status: created.status },
    });

    return NextResponse.json({ status: true, data: created }, { status: 201 });
  } catch {
    return NextResponse.json({ status: false, message: "Gagal membuat pengajuan." }, { status: 500 });
  }
}
