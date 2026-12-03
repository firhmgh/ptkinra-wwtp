import { NextResponse } from "next/server";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { appendAuditLog } from "@/lib/server/demo-store";

export async function POST(request: Request) {
  const session = await getSession();
  if (session) {
    appendAuditLog({
      actor_user_id: session.id,
      actor_identifier: session.login_identifier,
      actor_name: session.full_name,
      actor_role: session.role,
      action_code: "LOGOUT",
      entity_type: "wwtp_users",
      entity_id: session.id,
      ip_address: request.headers.get("x-forwarded-for") || "127.0.0.1",
    });
  }

  const res = NextResponse.json({ status: true });
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return res;
}
