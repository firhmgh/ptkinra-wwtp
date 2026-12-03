import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { angka } from "@/lib/format";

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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {store.tenants.map((t) => (
          <div key={t.id} className="card space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="eyebrow">{t.tenant_code}</div>
                <h2 className="text-base font-bold text-ink">{t.company_name}</h2>
                <div className="text-xs text-muted mt-0.5">
                  Luas Pemasaran: <strong className="text-ink">{angka(t.marketing_area_ha)} Ha</strong> ·{" "}
                  {t.marketing_plot_count} Kavling · PIC: {t.pic_name}
                </div>
              </div>
              <Chip
                tone={t.operational_status === "beroperasi" ? "good" : "warn"}
                label={t.operational_status.toUpperCase()}
              />
            </div>

            {t.plot_discrepancy_flag && (
              <div
                className="p-3 rounded-smcard text-xs"
                style={{
                  background: "color-mix(in srgb, var(--warn) 12%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--warn) 40%, transparent)",
                }}
              >
                <strong className="text-warn">Flag Selisih Kavling (Otoritas Pemasaran):</strong>{" "}
                <span className="text-ink-2">{t.plot_discrepancy_note}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-smcard bg-surface-2 border border-[var(--line)] space-y-1">
                <div className="eyebrow text-[10px]">Data Rencana (RKL-RPL)</div>
                <div>WTP: <strong className="font-mono">{angka(t.planned_wtp_m3_month)} m³/bln</strong></div>
                <div>WWTP: <strong className="font-mono">{angka(t.planned_wwtp_m3_month)} m³/bln</strong></div>
                <div>Listrik: <strong className="font-mono">{angka(t.planned_electricity_kwh)} kWh</strong></div>
                <div>Karyawan: <strong className="font-mono">{angka(t.planned_employees_total)} org</strong></div>
              </div>
              <div className="p-3 rounded-smcard bg-surface-2 border border-[var(--line)] space-y-1">
                <div className="eyebrow text-[10px]">Data Aktual ({t.actual_data_period})</div>
                <div>Karyawan WNI: <strong className="font-mono">{angka(t.actual_employees_wni)} org</strong></div>
                <div>Karyawan WNA: <strong className="font-mono">{angka(t.actual_employees_wna)} org</strong></div>
                <div className="text-muted pt-1">{t.planned_emission_summary}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
