import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSessionToken,
  getSession,
} from "@/lib/auth/session";
import { hashPassword, validateNewPassword } from "@/lib/auth/password";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { createSupabaseAuthClient, toInternalAuthEmail } from "@/lib/auth/supabase-auth";
import type { SessionUser } from "@/lib/types";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { status: false, message: "Sesi tidak valid." },
      { status: 401 }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { status: false, message: "Konfigurasi Supabase belum tersedia di server." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const currentPassword = String(body.current_password || "");
    const newPassword = String(body.new_password || "");
    const confirmPassword = String(body.confirm_password || "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { status: false, message: "Seluruh kolom kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { status: false, message: "Konfirmasi kata sandi baru tidak cocok." },
        { status: 400 }
      );
    }

    const complexityErr = validateNewPassword(newPassword);
    if (complexityErr) {
      return NextResponse.json(
        { status: false, message: complexityErr },
        { status: 400 }
      );
    }

    const { data: user, error: userErr } = await admin
      .from("wwtp_users")
      .select("*")
      .eq("id", session.id)
      .single();

    if (userErr || !user) {
      return NextResponse.json(
        { status: false, message: "Akun tidak ditemukan." },
        { status: 404 }
      );
    }

    // Verifikasi kata sandi saat ini melalui Supabase Auth
    const authEmail =
      user.email || (user.nik_sap ? toInternalAuthEmail(user.nik_sap) : user.login_identifier);
    const authClient = createSupabaseAuthClient();
    const { error: verifyErr } = await authClient.auth.signInWithPassword({
      email: authEmail,
      password: currentPassword,
    });

    if (verifyErr) {
      return NextResponse.json(
        { status: false, message: "Kata sandi saat ini tidak sesuai." },
        { status: 400 }
      );
    }

    // Perbarui kata sandi langsung di Supabase Auth
    const { error: updateAuthErr } = await admin.auth.admin.updateUserById(user.id, {
      password: newPassword,
    });
    if (updateAuthErr) {
      return NextResponse.json(
        { status: false, message: `Gagal memperbarui sandi di Supabase Auth: ${updateAuthErr.message}` },
        { status: 500 }
      );
    }

    const nextVersion = (user.token_version || 1) + 1;
    await admin
      .from("wwtp_users")
      .update({
        password_hash: hashPassword(newPassword),
        must_change_password: false,
        password_changed_at: new Date().toISOString(),
        token_version: nextVersion,
      })
      .eq("id", user.id);

    const updatedSession: SessionUser = {
      ...session,
      must_change_password: false,
      token_version: nextVersion,
    };
    const token = await createSessionToken(updatedSession);

    await admin.from("wwtp_audit_logs").insert({
      actor_user_id: user.id,
      actor_identifier: user.login_identifier,
      actor_name: user.full_name,
      actor_role: user.role,
      action_code: "PASSWORD_CHANGE",
      entity_type: "wwtp_users",
      entity_id: user.id,
      after_data: { must_change_password: false, token_version: nextVersion },
      ip_address: request.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    const res = NextResponse.json({
      status: true,
      message: "Kata sandi berhasil diperbarui.",
      user: updatedSession,
    });
    res.cookies.set({
      ...buildSessionCookieOptions(),
      value: token,
    });
    return res;
  } catch {
    return NextResponse.json(
      { status: false, message: "Gagal memperbarui kata sandi." },
      { status: 500 }
    );
  }
}
