import type { RklSubmission, SessionUser, UserRole } from "@/lib/types";

export type AppPermission =
  | "rkl:submit"
  | "rkl:claim_lock"
  | "rkl:verify_admin"
  | "rkl:approve_ketua"
  | "rkl:decide_direktur"
  | "rkl:unlock_emergency"
  | "surat:create"
  | "surat:sign"
  | "surat:template_manage"
  | "tenant:flag_plot"
  | "tenant:validate_plot"
  | "utilitas:write"
  | "semester:submit"
  | "semester:verify"
  | "checklist:write"
  | "checklist:verify_ptp_spi"
  | "ispu:manual_input"
  | "ispu:manage_station"
  | "users:manage"
  | "status_config:manage"
  | "audit:view_all";

export const ROLE_ALLOWED_ROUTES: Record<UserRole, string[]> = {
  superadmin_it: ["/", "/pengaturan/pengguna", "/arsip-dokumen", "/ispu", "/audit-trail", "/ubah-sandi"],
  bmrti_it: ["/", "/pengaturan/pengguna", "/arsip-dokumen", "/ispu", "/audit-trail", "/ubah-sandi"],
  kasubag_ipal: [
    "/",
    "/rkl-rpl",
    "/surat-resmi",
    "/tenant",
    "/utilitas",
    "/laporan-semester",
    "/checklist-audit",
    "/ispu",
    "/arsip-dokumen",
    "/ubah-sandi",
  ],
  reviewer: ["/", "/rkl-rpl", "/surat-resmi", "/ispu", "/arsip-dokumen", "/ubah-sandi"],
  ketua_tim: [
    "/",
    "/rkl-rpl",
    "/surat-resmi",
    "/tenant",
    "/laporan-semester",
    "/checklist-audit",
    "/ispu",
    "/arsip-dokumen",
    "/ubah-sandi",
  ],
  tenant: [
    "/",
    "/rkl-rpl",
    "/surat-resmi",
    "/utilitas",
    "/laporan-semester",
    "/ispu",
    "/arsip-dokumen",
    "/ubah-sandi",
  ],
  manajemen: [
    "/",
    "/rkl-rpl",
    "/surat-resmi",
    "/tenant",
    "/utilitas",
    "/laporan-semester",
    "/ispu",
    "/arsip-dokumen",
    "/ubah-sandi",
  ],
  pemasaran: ["/", "/tenant", "/ubah-sandi"],
  spi: [
    "/",
    "/rkl-rpl",
    "/surat-resmi",
    "/tenant",
    "/utilitas",
    "/laporan-semester",
    "/checklist-audit",
    "/arsip-dokumen",
    "/audit-trail",
    "/ubah-sandi",
  ],
};

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  const allowed = ROLE_ALLOWED_ROUTES[role] || ["/", "/ubah-sandi"];
  return allowed.some((base) =>
    base === "/" ? pathname === "/" : pathname === base || pathname.startsWith(`${base}/`)
  );
}

const ROLE_PERMISSIONS: Record<UserRole, AppPermission[]> = {
  superadmin_it: [
    "rkl:unlock_emergency",
    "surat:template_manage",
    "ispu:manage_station",
    "users:manage",
    "status_config:manage",
    "audit:view_all",
  ],
  bmrti_it: ["users:manage", "ispu:manage_station", "audit:view_all"],
  kasubag_ipal: [
    "rkl:claim_lock",
    "rkl:verify_admin",
    "surat:create",
    "tenant:flag_plot",
    "utilitas:write",
    "semester:verify",
    "checklist:write",
    "ispu:manual_input",
  ],
  reviewer: ["rkl:claim_lock", "rkl:verify_admin", "surat:create"],
  ketua_tim: [
    "rkl:approve_ketua",
    "rkl:unlock_emergency",
    "surat:create",
    "surat:sign",
    "checklist:write",
  ],
  tenant: ["rkl:submit", "semester:submit"],
  manajemen: ["rkl:decide_direktur", "surat:sign", "audit:view_all"],
  pemasaran: ["tenant:validate_plot"],
  spi: ["checklist:verify_ptp_spi", "audit:view_all"],
};

export function hasPermission(user: SessionUser | null, perm: AppPermission): boolean {
  if (!user) return false;
  if (user.permission_overrides && perm in user.permission_overrides) {
    return Boolean(user.permission_overrides[perm]);
  }
  const base = ROLE_PERMISSIONS[user.role] || [];
  if (base.includes(perm)) return true;
  if (user.is_rkl_reviewer && (perm === "rkl:claim_lock" || perm === "rkl:verify_admin")) {
    return true;
  }
  return false;
}

export function canAccessTenantRecord(user: SessionUser | null, recordTenantId: string | null): boolean {
  if (!user) return false;
  if (user.role === "tenant") {
    return Boolean(user.tenant_id && recordTenantId && user.tenant_id === recordTenantId);
  }
  return true;
}

export function filterSubmissionsByRole(user: SessionUser, submissions: RklSubmission[]): RklSubmission[] {
  if (user.role === "tenant") {
    return submissions.filter((s) => s.tenant_id === user.tenant_id);
  }
  if (user.role === "reviewer") {
    // Reviewer hanya melihat keranjang OPEN (menunggu_reviewer) + berkas yang dikunci olehnya sendiri
    return submissions.filter(
      (s) => s.status === "menunggu_reviewer" || s.locked_by_user_id === user.id
    );
  }
  return submissions;
}

export function canApproveKetuaSoD(
  user: SessionUser,
  lockedByUserId: string | null,
  adminVerifiedByUserId: string | null
): boolean {
  if (!hasPermission(user, "rkl:approve_ketua")) return false;
  if (lockedByUserId && lockedByUserId === user.id) return false;
  if (adminVerifiedByUserId && adminVerifiedByUserId === user.id) return false;
  return true;
}
