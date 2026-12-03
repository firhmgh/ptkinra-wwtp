import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { SemesterTableClient } from "@/components/semester/SemesterTableClient";

export const dynamic = "force-dynamic";

export default async function LaporanSemesterPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const reports =
    session.role === "tenant"
      ? store.semesterReports.filter((r) => r.tenant_id === session.tenant_id)
      : store.semesterReports;

  return (
    <AppShell
      user={session}
      eyebrow="Penertiban Laporan Semesteran · Efektif S2 2026"
      pageTitle="Laporan Lingkungan Semesteran & Bukti Lapor Digital"
    >
      <SemesterTableClient reports={reports} />
    </AppShell>
  );
}
