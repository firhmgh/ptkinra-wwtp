import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { canAccessRoute } from "@/lib/auth/rbac";

const PUBLIC_PATHS = [
  "/login",
  "/api/auth/login",
  "/api/health/supabase",
  "/api/iot/ispu/ingest",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/brand") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { status: false, message: "Sesi tidak valid atau telah berakhir." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (
    session.must_change_password &&
    pathname !== "/ubah-sandi" &&
    !pathname.startsWith("/api/auth/")
  ) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { status: false, message: "Wajib mengganti kata sandi awal terlebih dahulu." },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL("/ubah-sandi", request.url));
  }

  // Enforce RBAC route guard di sisi server
  if (!pathname.startsWith("/api/") && !canAccessRoute(session.role, pathname)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
