import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { angka } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UtilitasPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const records =
    session.role === "tenant"
      ? store.utilityRecords.filter((r) => r.tenant_id === session.tenant_id)
      : store.utilityRecords;
  const totalWtp = records.reduce((a, r) => a + r.wtp_clean_water_m3, 0);
  const totalWwtp = records.reduce((a, r) => a + r.wwtp_wastewater_m3, 0);
  const totalKwh = records.reduce((a, r) => a + r.electricity_kwh, 0);
  const totalEmp = records.reduce((a, r) => a + r.employees_wni + r.employees_wna, 0);

  return (
    <AppShell
      user={session}
      eyebrow="Operasional Kawasan · WTP, WWTP, Listrik, & Karyawan"
      pageTitle="Rekapitulasi Data Utilitas Aktual Tenant (November 2026)"
    >
      <div className="tiles mb-6">
        <div className="card">
          <div className="eyebrow">Total Air Bersih WTP</div>
          <div className="tile-value mt-2">{angka(totalWtp)} m³</div>
        </div>
        <div className="card">
          <div className="eyebrow">Total Limbah WWTP</div>
          <div className="tile-value mt-2">{angka(totalWwtp)} m³</div>
        </div>
        <div className="card">
          <div className="eyebrow">Total Listrik</div>
          <div className="tile-value mt-2">{angka(totalKwh)} kWh</div>
        </div>
        <div className="card">
          <div className="eyebrow">Total Karyawan Aktual</div>
          <div className="tile-value mt-2">{angka(totalEmp)} org</div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Tenant</th>
                <th className="num">WTP (m³)</th>
                <th className="num">WWTP (m³)</th>
                <th className="num">Listrik (kWh)</th>
                <th>Mutu Limbah (pH/COD/BOD/TSS)</th>
                <th className="num">WNI / WNA</th>
                <th>Sumber Rekap</th>
              </tr>
            </thead>
            <tbody>
              {records.map((u) => (
                <tr key={u.id}>
                  <td className="font-semibold text-xs text-ink">{u.tenant_name}</td>
                  <td className="num">{angka(u.wtp_clean_water_m3)}</td>
                  <td className="num">{angka(u.wwtp_wastewater_m3)}</td>
                  <td className="num">{angka(u.electricity_kwh)}</td>
                  <td className="font-mono text-xs text-muted">
                    pH {u.wwtp_quality_metrics.ph} · COD {u.wwtp_quality_metrics.cod} · BOD{" "}
                    {u.wwtp_quality_metrics.bod} · TSS {u.wwtp_quality_metrics.tss}
                  </td>
                  <td className="num">
                    {angka(u.employees_wni)} / {angka(u.employees_wna)}
                  </td>
                  <td className="text-xs text-muted">{u.source_reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
