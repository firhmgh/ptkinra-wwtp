import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { tanggalWib } from "@/lib/format";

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
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Tenant</th>
                <th>Periode</th>
                <th>Template</th>
                <th>Tgl Unggah</th>
                <th>Status Verifikasi</th>
                <th>No. Bukti Lapor Digital</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td className="font-semibold text-xs text-ink">{r.tenant_name}</td>
                  <td className="font-mono text-xs">S{r.semester} {r.report_year}</td>
                  <td className="font-mono text-xs">{r.template_version}</td>
                  <td className="text-xs">{tanggalWib(r.submitted_at)}</td>
                  <td>
                    <Chip
                      tone={
                        r.status === "diterima_terbit_bukti"
                          ? "good"
                          : r.status === "ditolak_format"
                          ? "crit"
                          : "warn"
                      }
                      label={r.status.replace(/_/g, " ").toUpperCase()}
                    />
                  </td>
                  <td className="font-mono text-xs text-brand font-semibold">
                    {r.receipt_number || "–"}
                  </td>
                  <td className="text-xs text-muted max-w-[260px]">
                    {r.rejection_reason || (r.verified_by_name ? `Diverifikasi oleh ${r.verified_by_name}` : "Menunggu verifikasi Kasubag IPAL")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
