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
  sidang_date: string | null;
  sidang_time: string | null;
  sidang_location: string | null;
  sidang_notes: string | null;
  sidang_scheduled_at: string | null;
  sidang_scheduled_by_name: string | null;
  sidang_invitation_number: string | null;
  sidang_invitation_subject: string | null;
  sidang_invitation_note: string | null;
  sidang_invitation_sent_at: string | null;
  sidang_invitation_by_name: string | null;
}

export interface RklDocRow {
  id: string;
  version_number: number;
  original_filename: string;
  original_size_bytes: number;
  uploaded_by_user_id: string;
  uploaded_by_name: string;
  created_at: string;
  doc_category?: string;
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

/** Akun KINRA yang berwenang menetapkan/memperbarui jadwal sidang & menerbitkan surat undangan sidang. */
export function canManageSidang(user: SessionUser): boolean {
  return ["ketua_tim", "kasubag_ipal", "reviewer", "manajemen", "superadmin_it", "bmrti_it"].includes(
    user.role
  );
}

const SELECT_SUB_BASE =
  "id, register_number, tenant_id, submission_type, project_title, status, revision_round, locked_by_user_id, submitted_at, updated_at, completed_at, sidang_date, tenant:wwtp_tenants(company_name, tenant_code), locker:wwtp_users!wwtp_rkl_submissions_locked_by_user_id_fkey(full_name)";

const SELECT_SUB_FULL =
  "id, register_number, tenant_id, submission_type, project_title, status, revision_round, locked_by_user_id, submitted_at, updated_at, completed_at, sidang_date, sidang_time, sidang_location, sidang_notes, sidang_scheduled_by_user_id, sidang_scheduled_at, sidang_invitation_number, sidang_invitation_subject, sidang_invitation_note, sidang_invitation_sent_at, sidang_invitation_by_user_id, tenant:wwtp_tenants(company_name, tenant_code), locker:wwtp_users!wwtp_rkl_submissions_locked_by_user_id_fkey(full_name)";

type RawSub = {
  id: string;
  register_number: string;
  tenant_id: string;
  submission_type: string;
  project_title: string;
  status: string;
  revision_round: number;
  locked_by_user_id: string | null;
  submitted_at: string;
  updated_at: string;
  completed_at: string | null;
  sidang_date?: string | null;
  sidang_time?: string | null;
  sidang_location?: string | null;
  sidang_notes?: string | null;
  sidang_scheduled_by_user_id?: string | null;
  sidang_scheduled_at?: string | null;
  sidang_invitation_number?: string | null;
  sidang_invitation_subject?: string | null;
  sidang_invitation_note?: string | null;
  sidang_invitation_sent_at?: string | null;
  sidang_invitation_by_user_id?: string | null;
  tenant: { company_name: string; tenant_code: string } | { company_name: string; tenant_code: string }[] | null;
  locker: { full_name: string } | { full_name: string }[] | null;
};

function one<T>(v: T | T[] | null): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v;
}

function mapSub(r: RawSub, userNames: Map<string, string>): RklRow {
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
    sidang_date: r.sidang_date ?? null,
    sidang_time: r.sidang_time ?? null,
    sidang_location: r.sidang_location ?? null,
    sidang_notes: r.sidang_notes ?? null,
    sidang_scheduled_at: r.sidang_scheduled_at ?? null,
    sidang_scheduled_by_name: r.sidang_scheduled_by_user_id
      ? userNames.get(r.sidang_scheduled_by_user_id) ?? null
      : null,
    sidang_invitation_number: r.sidang_invitation_number ?? null,
    sidang_invitation_subject: r.sidang_invitation_subject ?? null,
    sidang_invitation_note: r.sidang_invitation_note ?? null,
    sidang_invitation_sent_at: r.sidang_invitation_sent_at ?? null,
    sidang_invitation_by_name: r.sidang_invitation_by_user_id
      ? userNames.get(r.sidang_invitation_by_user_id) ?? null
      : null,
  };
}

async function resolveUserNames(rows: RawSub[]): Promise<Map<string, string>> {
  const ids = Array.from(
    new Set(
      rows
        .flatMap((r) => [r.sidang_scheduled_by_user_id, r.sidang_invitation_by_user_id])
        .filter((v): v is string => Boolean(v))
    )
  );
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data } = await db().from("wwtp_users").select("id, full_name").in("id", ids);
  for (const u of data || []) {
    if (u.id && u.full_name) map.set(u.id, u.full_name);
  }
  return map;
}

/** Daftar pengajuan sesuai role: Tenant → miliknya; Reviewer → antrean + yang dikunci olehnya; internal lain → semua (baca saja). */
export async function listSubmissions(user: SessionUser): Promise<RklRow[]> {
  if (user.role === "tenant" && !user.tenant_id) return [];

  const runQuery = (selectCols: string) => {
    let q = db()
      .from("wwtp_rkl_submissions")
      .select(selectCols)
      .eq("is_demo", false)
      .order("submitted_at", { ascending: false });
    if (user.role === "tenant" && user.tenant_id) {
      q = q.eq("tenant_id", user.tenant_id);
    } else if (user.role === "reviewer") {
      q = q.or(`status.eq.menunggu_reviewer,locked_by_user_id.eq.${user.id}`);
    }
    return q;
  };

  let { data, error } = await runQuery(SELECT_SUB_FULL);
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    const fallback = await runQuery(SELECT_SUB_BASE);
    data = fallback.data;
    error = fallback.error;
  }
  if (error) throw new RklError(500, `Gagal memuat pengajuan: ${error.message}`);
  const rawRows = (data || []) as unknown as RawSub[];
  const userNames = await resolveUserNames(rawRows);
  return rawRows.map((r) => mapSub(r, userNames));
}

export function canViewSubmission(user: SessionUser, sub: RklRow): boolean {
  if (user.role === "tenant") return Boolean(user.tenant_id) && user.tenant_id === sub.tenant_id;
  if (user.role === "reviewer") {
    return sub.status === "menunggu_reviewer" || sub.locked_by_user_id === user.id;
  }
  return true;
}

export async function getSubmission(idOrReg: string, user: SessionUser): Promise<RklRow> {
  const key = decodeURIComponent(idOrReg || "").trim();
  const isUuid = /^[0-9a-f-]{36}$/i.test(key);
  const isReg = /^[A-Z0-9-]{4,40}$/i.test(key);
  if (!isUuid && !isReg) throw new RklError(404, "Pengajuan tidak ditemukan.");

  const runQuery = (selectCols: string) => {
    const q = db().from("wwtp_rkl_submissions").select(selectCols);
    return isUuid ? q.eq("id", key).maybeSingle() : q.eq("register_number", key.toUpperCase()).maybeSingle();
  };

  let { data, error } = await runQuery(SELECT_SUB_FULL);
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    const fallback = await runQuery(SELECT_SUB_BASE);
    data = fallback.data;
    error = fallback.error;
  }
  if (error) throw new RklError(500, error.message);
  if (!data) throw new RklError(404, "Pengajuan tidak ditemukan.");
  const raw = data as unknown as RawSub;
  const userNames = await resolveUserNames([raw]);
  const sub = mapSub(raw, userNames);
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

export async function listInvitationDocuments(submissionId: string): Promise<RklDocRow[]> {
  const { data, error } = await db()
    .from("wwtp_documents")
    .select(
      "id, version_number, original_filename, original_size_bytes, uploaded_by_user_id, created_at, doc_category, uploader:wwtp_users!wwtp_documents_uploaded_by_user_id_fkey(full_name)"
    )
    .eq("entity_type", "official_letter")
    .eq("entity_id", submissionId)
    .order("created_at", { ascending: true });
  if (error) throw new RklError(500, error.message);
  return (
    data as unknown as Array<
      RklDocRow & { uploader: { full_name: string } | { full_name: string }[] | null }
    >
  ).map((d) => ({
    id: d.id,
    version_number: d.version_number,
    original_filename: d.original_filename,
    original_size_bytes: d.original_size_bytes,
    uploaded_by_user_id: d.uploaded_by_user_id,
    uploaded_by_name: one(d.uploader)?.full_name ?? "-",
    created_at: d.created_at,
    doc_category: d.doc_category,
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

/** Validasi berkas yang sudah diunggah ke storage: lokasi sesuai prefix, ukuran ≤ 50 MB, MIME & signature PDF. */
export async function verifyUploadedPdf(
  user: SessionUser,
  objectPath: string,
  customFolder?: string
): Promise<{ size: number }> {
  const folder = customFolder ?? user.tenant_id;
  if (!folder) throw new RklError(403, "Akun pengunggah tidak valid.");
  const prefix = `${folder}/`;
  if (!objectPath.startsWith(prefix) || !/^[a-z0-9-]+\/[0-9a-f-]{36}\.pdf$/i.test(objectPath)) {
    throw new RklError(400, "Lokasi berkas tidak valid.");
  }
  const sb = db();
  const fileName = objectPath.slice(prefix.length);
  const { data: listed, error } = await sb.storage.from(RKL_BUCKET).list(folder, { search: fileName, limit: 5 });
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

export async function insertInvitationDocument(
  user: SessionUser,
  submissionId: string,
  tenantId: string,
  version: number,
  objectPath: string,
  filename: string,
  size: number,
  docCategory: "surat_undangan_sidang" | "lampiran_undangan_sidang"
): Promise<string> {
  const sb = db();
  const { data, error } = await sb
    .from("wwtp_documents")
    .insert({
      entity_type: "official_letter",
      entity_id: submissionId,
      tenant_id: tenantId,
      doc_category: docCategory,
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
    await sb.storage.from(RKL_BUCKET).remove([objectPath]).catch(() => {});
    throw new RklError(500, `Gagal menyimpan dokumen undangan: ${error.message}`);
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
