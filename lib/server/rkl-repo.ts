import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { hasPermission } from "@/lib/auth/rbac";
import type { SessionUser } from "@/lib/types";

export const RKL_BUCKET = "rkl-documents";
export const RKL_MAX_BYTES = 50 * 1024 * 1024; // 50 MB
export const RKL_ENTITY = "wwtp_rkl_submissions";

export type RklSimpleStatus =
  | "menunggu_reviewer"
  | "sedang_diperiksa"
  | "perlu_perbaikan"
  | "revisi_dikirim"
  | "disetujui";

export interface RklRow {
  id: string;
  register_number: string;
  tenant_id: string;
  tenant_name: string;
  tenant_code: string;
  submission_type: string;
  project_title: string;
  status: string;
  revision_round: number;
  locked_by_user_id: string | null;
  locked_by_name: string | null;
  submitted_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface RklDocRow {
  id: string;
  version_number: number;
  original_filename: string;
  original_size_bytes: number;
  uploaded_by_user_id: string;
  uploaded_by_name: string;
  created_at: string;
}

export interface RklEvent {
  id: string;
  occurred_at: string;
  action_code: string;
  actor_name: string;
  actor_role: string;
  note: string | null;
  filename: string | null;
  version: number | null;
  status_before: string | null;
  status_after: string | null;
}

export class RklError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function db(): SupabaseClient {
  const sb = getSupabaseAdmin();
  if (!sb) throw new RklError(503, "Konfigurasi database belum tersedia.");
  return sb;
}

export function canReview(user: SessionUser): boolean {
  return user.role !== "tenant" && hasPermission(user, "rkl:verify_admin");
}

/** Hanya Ketua Tim (atau superadmin_it / override resmi) yang boleh menyetujui tahap akhir, dengan SoD ketat. */
export function canApproveAsKetua(
  user: SessionUser,
  lockedByUserId: string | null
): boolean {
  if (user.role === "tenant" || user.role === "reviewer" || user.role === "kasubag_ipal") {
    if (!user.permission_overrides?.["rkl:approve_ketua"]) return false;
  }
  if (!hasPermission(user, "rkl:approve_ketua")) return false;
  if (lockedByUserId && lockedByUserId === user.id) return false;
  return true;
}

const SELECT_SUB =
  "id, register_number, tenant_id, submission_type, project_title, status, revision_round, locked_by_user_id, submitted_at, updated_at, completed_at, tenant:wwtp_tenants(company_name, tenant_code), locker:wwtp_users!wwtp_rkl_submissions_locked_by_user_id_fkey(full_name)";

type RawSub = Omit<RklRow, "tenant_name" | "tenant_code" | "locked_by_name"> & {
  tenant: { company_name: string; tenant_code: string } | { company_name: string; tenant_code: string }[] | null;
  locker: { full_name: string } | { full_name: string }[] | null;
};

function one<T>(v: T | T[] | null): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v;
}

function mapSub(r: RawSub): RklRow {
  const t = one(r.tenant);
  const l = one(r.locker);
  return {
    id: r.id,
    register_number: r.register_number,
    tenant_id: r.tenant_id,
    tenant_name: t?.company_name ?? "-",
    tenant_code: t?.tenant_code ?? "-",
    submission_type: r.submission_type,
    project_title: r.project_title,
    status: r.status,
    revision_round: r.revision_round,
    locked_by_user_id: r.locked_by_user_id,
    locked_by_name: l?.full_name ?? null,
    submitted_at: r.submitted_at,
    updated_at: r.updated_at,
    completed_at: r.completed_at,
  };
}

/** Daftar pengajuan sesuai role: Tenant → miliknya; Reviewer → antrean + yang dikunci olehnya; internal lain → semua (baca saja). */
export async function listSubmissions(user: SessionUser): Promise<RklRow[]> {
  let q = db()
    .from("wwtp_rkl_submissions")
    .select(SELECT_SUB)
    .eq("is_demo", false)
    .order("submitted_at", { ascending: false });
  if (user.role === "tenant") {
    if (!user.tenant_id) return [];
    q = q.eq("tenant_id", user.tenant_id);
  } else if (user.role === "reviewer") {
    q = q.or(`status.eq.menunggu_reviewer,locked_by_user_id.eq.${user.id}`);
  }
  const { data, error } = await q;
  if (error) throw new RklError(500, `Gagal memuat pengajuan: ${error.message}`);
  return (data as unknown as RawSub[]).map(mapSub);
}

export function canViewSubmission(user: SessionUser, sub: RklRow): boolean {
  if (user.role === "tenant") return Boolean(user.tenant_id) && user.tenant_id === sub.tenant_id;
  if (user.role === "reviewer") {
    return sub.status === "menunggu_reviewer" || sub.locked_by_user_id === user.id;
  }
  return true;
}

export async function getSubmission(id: string, user: SessionUser): Promise<RklRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new RklError(404, "Pengajuan tidak ditemukan.");
  const { data, error } = await db().from("wwtp_rkl_submissions").select(SELECT_SUB).eq("id", id).maybeSingle();
  if (error) throw new RklError(500, error.message);
  if (!data) throw new RklError(404, "Pengajuan tidak ditemukan.");
  const sub = mapSub(data as unknown as RawSub);
  if (!canViewSubmission(user, sub)) throw new RklError(403, "Anda tidak memiliki akses ke pengajuan ini.");
  return sub;
}

export async function listDocuments(submissionId: string): Promise<RklDocRow[]> {
  const { data, error } = await db()
    .from("wwtp_documents")
    .select("id, version_number, original_filename, original_size_bytes, uploaded_by_user_id, created_at, uploader:wwtp_users!wwtp_documents_uploaded_by_user_id_fkey(full_name)")
    .eq("entity_type", "rkl_submission")
    .eq("entity_id", submissionId)
    .order("version_number", { ascending: true });
  if (error) throw new RklError(500, error.message);
  return (data as unknown as Array<RklDocRow & { uploader: { full_name: string } | { full_name: string }[] | null }>).map((d) => ({
    id: d.id,
    version_number: d.version_number,
    original_filename: d.original_filename,
    original_size_bytes: d.original_size_bytes,
    uploaded_by_user_id: d.uploaded_by_user_id,
    uploaded_by_name: one(d.uploader)?.full_name ?? "-",
    created_at: d.created_at,
  }));
}

/** Kronologi diambil dari wwtp_audit_logs (append-only, dilindungi trigger anti-UPDATE/DELETE). */
export async function listTimeline(submissionId: string): Promise<RklEvent[]> {
  const { data, error } = await db()
    .from("wwtp_audit_logs")
    .select("id, occurred_at, action_code, actor_name, actor_role, after_data")
    .eq("entity_type", RKL_ENTITY)
    .eq("entity_id", submissionId)
    .like("action_code", "RKL_%")
    .order("occurred_at", { ascending: true });
  if (error) throw new RklError(500, error.message);
  return (data || []).map((e) => {
    const a = (e.after_data || {}) as Record<string, unknown>;
    return {
      id: e.id,
      occurred_at: e.occurred_at,
      action_code: e.action_code,
      actor_name: e.actor_name,
      actor_role: e.actor_role,
      note: typeof a.note === "string" ? a.note : null,
      filename: typeof a.filename === "string" ? a.filename : null,
      version: typeof a.version === "number" ? a.version : null,
      status_before: typeof a.status_before === "string" ? a.status_before : null,
      status_after: typeof a.status_after === "string" ? a.status_after : (typeof a.status === "string" ? a.status : null),
    };
  });
}

export async function logEvent(
  user: SessionUser,
  submissionId: string,
  actionCode: string,
  afterData: Record<string, unknown>,
  ip: string | null
) {
  const { error } = await db().from("wwtp_audit_logs").insert({
    actor_user_id: user.id,
    actor_identifier: user.login_identifier,
    actor_name: user.full_name,
    actor_role: user.role,
    action_code: actionCode,
    entity_type: RKL_ENTITY,
    entity_id: submissionId,
    after_data: afterData,
    ip_address: ip,
  });
  if (error) throw new RklError(500, `Gagal mencatat kronologi: ${error.message}`);
}

/** Validasi berkas yang sudah diunggah ke storage: lokasi milik tenant, ukuran ≤ 50 MB, MIME & signature PDF. */
export async function verifyUploadedPdf(user: SessionUser, objectPath: string): Promise<{ size: number }> {
  if (!user.tenant_id) throw new RklError(403, "Akun tenant tidak valid.");
  const prefix = `${user.tenant_id}/`;
  if (!objectPath.startsWith(prefix) || !/^[0-9a-f-]+\/[0-9a-f-]{36}\.pdf$/i.test(objectPath)) {
    throw new RklError(400, "Lokasi berkas tidak valid.");
  }
  const sb = db();
  const fileName = objectPath.slice(prefix.length);
  const { data: listed, error } = await sb.storage.from(RKL_BUCKET).list(user.tenant_id, { search: fileName, limit: 5 });
  if (error) throw new RklError(500, error.message);
  const obj = listed?.find((o) => o.name === fileName);
  if (!obj) throw new RklError(400, "Berkas belum terunggah. Silakan unggah ulang.");
  const meta = (obj.metadata || {}) as { size?: number; mimetype?: string };
  const size = Number(meta.size || 0);
  if (!size || size > RKL_MAX_BYTES) {
    await sb.storage.from(RKL_BUCKET).remove([objectPath]);
    throw new RklError(400, "Ukuran berkas melebihi batas 50 MB.");
  }
  if (meta.mimetype !== "application/pdf") {
    await sb.storage.from(RKL_BUCKET).remove([objectPath]);
    throw new RklError(400, "Berkas harus berformat PDF.");
  }
  // Periksa signature "%PDF-" pada 5 byte pertama
  const { data: signed } = await sb.storage.from(RKL_BUCKET).createSignedUrl(objectPath, 60);
  if (!signed?.signedUrl) throw new RklError(500, "Gagal memverifikasi isi berkas.");
  const head = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-4" } });
  const bytes = new Uint8Array(await head.arrayBuffer()).slice(0, 5);
  if (String.fromCharCode(...Array.from(bytes)) !== "%PDF-") {
    await sb.storage.from(RKL_BUCKET).remove([objectPath]);
    throw new RklError(400, "Isi berkas bukan dokumen PDF yang valid.");
  }
  const { count } = await sb
    .from("wwtp_documents")
    .select("id", { count: "exact", head: true })
    .eq("supabase_object_path", objectPath);
  if ((count || 0) > 0) throw new RklError(409, "Berkas ini sudah pernah digunakan.");
  return { size };
}

export async function insertDocument(
  user: SessionUser,
  submissionId: string,
  version: number,
  objectPath: string,
  filename: string,
  size: number
): Promise<string> {
  const sb = db();
  // Tandai versi sebelumnya bukan versi aktif (riwayat tetap tersimpan permanen)
  await sb
    .from("wwtp_documents")
    .update({ is_active_final: false })
    .eq("entity_type", "rkl_submission")
    .eq("entity_id", submissionId);

  const { data, error } = await sb
    .from("wwtp_documents")
    .insert({
      entity_type: "rkl_submission",
      entity_id: submissionId,
      tenant_id: user.tenant_id,
      doc_category: "dokumen_rkl_rpl",
      version_number: version,
      is_active_final: true,
      original_filename: filename,
      mime_type: "application/pdf",
      original_size_bytes: size,
      storage_status: "active_supabase",
      supabase_bucket: RKL_BUCKET,
      supabase_object_path: objectPath,
      uploaded_by_user_id: user.id,
    })
    .select("id")
    .single();
  if (error) {
    // Rollback aman: hapus berkas orphan dari storage jika simpan metadata gagal
    await sb.storage.from(RKL_BUCKET).remove([objectPath]).catch(() => {});
    throw new RklError(500, `Gagal menyimpan dokumen: ${error.message}`);
  }
  return data.id as string;
}

export function sanitizeFilename(name: string): string {
  const base = String(name || "").split(/[\\/]/).pop() || "dokumen.pdf";
  const clean = base.replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  return clean.toLowerCase().endsWith(".pdf") ? clean : `${clean}.pdf`;
}

export function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}
