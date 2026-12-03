import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { ChecklistTableClient } from "@/components/checklist/ChecklistTableClient";

export const dynamic = "force-dynamic";

export default async function ChecklistAuditPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "tenant" || session.role === "pemasaran") redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Checklist Audit Digital (Paperless) · SOP-BMRTI-09"
      pageTitle="Ceklis Operasional WWTP, WTP, Pemanasan Genset & Tindak Lanjut PTP"
    >
      <ChecklistTableClient checklists={store.checklists} />
    </AppShell>
  );
}
