import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSessionToken,
  getSession,
} from "@/lib/auth/session";
import {
  hashPassword,
  validateNewPassword,
  verifyPassword,
} from "@/lib/auth/password";
import { appendAuditLog, getDemoStore } from "@/lib/server/demo-store";
import type { SessionUser } from "@/lib/types";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { status: false, message: "Sesi tidak valid." },
      { status: 401 }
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

    const store = getDemoStore();
    const user = store.users.find((u) => u.id === session.id);
    if (!user) {
      return NextResponse.json(
        { status: false, message: "Akun tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!verifyPassword(currentPassword, user.password_hash)) {
      return NextResponse.json(
        { status: false, message: "Kata sandi saat ini tidak sesuai." },
        { status: 400 }
      );
    }

    user.password_hash = hashPassword(newPassword);
    user.must_change_password = false;
    user.token_version += 1;

    const updatedSession: SessionUser = {
      ...session,
      must_change_password: false,
      token_version: user.token_version,
    };
    const token = await createSessionToken(updatedSession);

    appendAuditLog({
      actor_user_id: user.id,
      actor_identifier: user.login_identifier,
      actor_name: user.full_name,
      actor_role: user.role,
      action_code: "PASSWORD_CHANGE",
      entity_type: "wwtp_users",
      entity_id: user.id,
      after_data: { must_change_password: false, token_version: user.token_version },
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
