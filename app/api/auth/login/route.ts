import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { createSupabaseAuthClient, toInternalAuthEmail } from "@/lib/auth/supabase-auth";
import { buildSessionCookieOptions, createSessionToken } from "@/lib/auth/session";
import type { SessionUser, UserRole } from "@/lib/types";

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

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { status: false, message: "Konfigurasi server Supabase belum tersedia." },
        { status: 503 }
      );
    }

    const normalizedId = rawId.toLowerCase();

    // 1. Cari profil pengguna di public.wwtp_users berdasarkan login_identifier, nik_sap, atau email
    const { data: user, error: queryErr } = await admin
      .from("wwtp_users")
      .select("*")
      .or(
        `login_identifier.eq.${normalizedId},nik_sap.eq.${rawId},email.eq.${normalizedId}`
      )
      .maybeSingle();

    if (queryErr || !user) {
      await admin.from("wwtp_audit_logs").insert({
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
        { status: false, message: "Akun terkunci sementara karena terlalu banyak percobaan gagal." },
        { status: 429 }
      );
    }

    // 2. Autentikasi sungguhan ke Supabase Auth (auth.users)
    const authEmail =
      user.email ||
      (user.nik_sap ? toInternalAuthEmail(user.nik_sap) : normalizedId);

    const authClient = createSupabaseAuthClient();
    const { data: authData, error: authErr } = await authClient.auth.signInWithPassword({
      email: authEmail,
      password,
    });

    if (authErr || !authData.user) {
      const nextFailed = (user.failed_login_attempts || 0) + 1;
      const lockedUntil =
        nextFailed >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
          : null;

      await admin
        .from("wwtp_users")
        .update({ failed_login_attempts: nextFailed, locked_until: lockedUntil })
        .eq("id", user.id);

      await admin.from("wwtp_audit_logs").insert({
        actor_user_id: user.id,
        actor_identifier: user.login_identifier,
        actor_name: user.full_name,
        actor_role: user.role,
        action_code: "LOGIN_FAIL",
        entity_type: "wwtp_users",
        entity_id: user.id,
        after_data: { failed_attempts: nextFailed },
        ip_address: ip,
      });

      return NextResponse.json(
        { status: false, message: "NIK SAP / Email atau Kata Sandi salah." },
        { status: 401 }
      );
    }

    // 3. Reset counter gagal & catat last_login_at
    await admin
      .from("wwtp_users")
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: new Date().toISOString(),
      })
      .eq("id", user.id);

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
      role: user.role as UserRole,
      is_rkl_reviewer: Boolean(user.is_rkl_reviewer),
      permission_overrides: user.permission_overrides || {},
      must_change_password: Boolean(user.must_change_password),
      token_version: user.token_version || 1,
      is_demo: false,
    };

    const token = await createSessionToken(sessionUser);

    await admin.from("wwtp_audit_logs").insert({
      actor_user_id: user.id,
      actor_identifier: user.login_identifier,
      actor_name: user.full_name,
      actor_role: user.role,
      action_code: "LOGIN_OK",
      entity_type: "wwtp_users",
      entity_id: user.id,
      after_data: { must_change_password: sessionUser.must_change_password, auth_uid: authData.user.id },
      ip_address: ip,
    });

    const response = NextResponse.json({
      status: true,
      user: sessionUser,
      must_change_password: sessionUser.must_change_password,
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
