import { NextResponse } from "next/server";
import { getDemoStore, appendAuditLog } from "@/lib/server/demo-store";
import { verifyPassword } from "@/lib/auth/password";
import { buildSessionCookieOptions, createSessionToken } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/types";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawId = String(body.identifier || body.nik_sap || "").trim();
    const password = String(body.password || "");
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";

    if (!rawId || !password) {
      return NextResponse.json(
        { status: false, message: "NIK SAP / Email Tenant dan Kata Sandi wajib diisi." },
        { status: 400 }
      );
    }

    const normalizedId = rawId.toLowerCase();
    const store = getDemoStore();
    const user = store.users.find(
      (u) =>
        u.login_identifier.toLowerCase() === normalizedId ||
        (u.nik_sap && u.nik_sap.toLowerCase() === normalizedId) ||
        (u.email && u.email.toLowerCase() === normalizedId)
    );

    if (!user) {
      appendAuditLog({
        actor_user_id: null,
        actor_identifier: rawId,
        actor_name: "Tidak Dikenal",
        actor_role: "anonymous",
        action_code: "LOGIN_FAIL",
        entity_type: "wwtp_users",
        entity_id: null,
        after_data: { reason: "user_not_found" },
        ip_address: ip,
      });
      return NextResponse.json(
        { status: false, message: "NIK SAP / Email atau Kata Sandi salah." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { status: false, message: "Akun Anda dinonaktifkan. Hubungi Administrator BMRTI/IT PT KINRA." },
        { status: 403 }
      );
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return NextResponse.json(
        { status: false, message: "Akun terkunci sementara karena terlalu banyak percobaan gagal. Coba lagi nanti." },
        { status: 429 }
      );
    }

    const valid = verifyPassword(password, user.password_hash);
    if (!valid) {
      user.failed_login_attempts += 1;
      if (user.failed_login_attempts >= MAX_FAILED_ATTEMPTS) {
        user.locked_until = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString();
      }
      appendAuditLog({
        actor_user_id: user.id,
        actor_identifier: user.login_identifier,
        actor_name: user.full_name,
        actor_role: user.role,
        action_code: "LOGIN_FAIL",
        entity_type: "wwtp_users",
        entity_id: user.id,
        after_data: { failed_attempts: user.failed_login_attempts },
        ip_address: ip,
      });
      return NextResponse.json(
        { status: false, message: "NIK SAP / Email atau Kata Sandi salah." },
        { status: 401 }
      );
    }

    user.failed_login_attempts = 0;
    user.locked_until = null;
    user.last_login_at = new Date().toISOString();

    const sessionUser: SessionUser = {
      id: user.id,
      login_identifier: user.login_identifier,
      nik_sap: user.nik_sap,
      email: user.email,
      account_type: user.account_type,
      tenant_id: user.tenant_id,
      full_name: user.full_name,
      unit_kerja: user.unit_kerja,
      jabatan: user.jabatan,
      role: user.role,
      is_rkl_reviewer: user.is_rkl_reviewer,
      permission_overrides: user.permission_overrides,
      must_change_password: user.must_change_password,
      token_version: user.token_version,
      is_demo: user.is_demo,
    };

    const token = await createSessionToken(sessionUser);

    appendAuditLog({
      actor_user_id: user.id,
      actor_identifier: user.login_identifier,
      actor_name: user.full_name,
      actor_role: user.role,
      action_code: "LOGIN_OK",
      entity_type: "wwtp_users",
      entity_id: user.id,
      after_data: { must_change_password: user.must_change_password },
      ip_address: ip,
    });

    const response = NextResponse.json({
      status: true,
      user: sessionUser,
      must_change_password: user.must_change_password,
    });
    response.cookies.set({
      ...buildSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch {
    return NextResponse.json(
      { status: false, message: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
