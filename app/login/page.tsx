import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { LoginFormClient } from "@/components/login/LoginFormClient";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const session = await getSession();
  if (session) {
    if (session.must_change_password) {
      redirect("/ubah-sandi");
    }
    const nextPath = searchParams?.next;
    redirect(
      nextPath && nextPath.startsWith("/") && !nextPath.startsWith("/login")
        ? nextPath
        : "/"
    );
  }

  return <LoginFormClient nextUrl={searchParams?.next} />;
}
