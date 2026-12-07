import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { AuditTrailTableClient } from "@/components/audit/AuditTrailTableClient";

export const dynamic = "force-dynamic";

export default async function AuditTrailPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "tenant" || session.role === "pemasaran") redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Tata Kelola Audit · Append-Only Immutable"
      pageTitle="Audit Trail Permanen & Riwayat Perubahan Sistem"
    >
      <AuditTrailTableClient rows={store.auditLogs} />
    </AppShell>
  );
}
