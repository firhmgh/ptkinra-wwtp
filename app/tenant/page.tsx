import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { TenantTableClient } from "@/components/tenant/TenantTableClient";

export const dynamic = "force-dynamic";

export default async function TenantPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "tenant") redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Operasional & Tenant · Batas Kewenangan BPMPJ"
      pageTitle="Direktori Profil Tenant (Rencana vs Aktual & Validasi Kavling)"
    >
      <TenantTableClient tenants={store.tenants} />
    </AppShell>
  );
}
