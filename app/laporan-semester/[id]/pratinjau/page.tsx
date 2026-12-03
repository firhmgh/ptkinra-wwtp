import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canAccessTenantRecord } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { SemesterPaperClient } from "@/components/semester/SemesterPaperClient";

export const dynamic = "force-dynamic";

export default async function SemesterPratinjauPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const report = store.semesterReports.find((r) => r.id === params.id);
  if (!report) notFound();
  if (!canAccessTenantRecord(session, report.tenant_id)) {
    redirect("/laporan-semester");
  }

  return (
    <AppShell
      user={session}
      eyebrow={`Pratinjau Laporan Semesteran · ${report.receipt_number || `S${report.semester} ${report.report_year}`}`}
      pageTitle={`${report.tenant_name} — Semester ${report.semester} ${report.report_year}`}
    >
      <SemesterPaperClient report={report} />
    </AppShell>
  );
}
