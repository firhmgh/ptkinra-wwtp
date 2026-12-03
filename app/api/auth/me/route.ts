import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ status: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ status: true, user: session });
}
