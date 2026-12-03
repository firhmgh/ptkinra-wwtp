import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { tanggalWib } from "@/lib/format";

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
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="text-xs text-muted">
            Mode SOP aktif: <strong className="text-ink">Trial Run Hybrid (Cetak Ringkasan .paper)</strong> · Menunggu revisi SOP bersama SPI (TBD-18)
          </div>
          <Chip tone="warn" label="1 PTP Terbuka" />
        </div>

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Kode Ceklis</th>
                <th>Fasilitas</th>
                <th>Tanggal &amp; Shift</th>
                <th>Petugas</th>
                <th>Hasil</th>
                <th>PTP (SOP-BMRTI-09)</th>
                <th>Mode &amp; Cetak</th>
              </tr>
            </thead>
            <tbody>
              {store.checklists.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono text-xs font-semibold text-brand">{c.checklist_code}</td>
                  <td className="uppercase font-mono text-xs">{c.facility_type} ({c.frequency})</td>
                  <td className="text-xs">
                    {tanggalWib(c.inspection_date)} · {c.shift_or_slot}
                  </td>
                  <td className="text-xs font-medium text-ink">{c.recorded_by_name}</td>
                  <td>
                    <Chip
                      tone={c.overall_status === "normal" ? "good" : c.overall_status === "kritis" ? "crit" : "warn"}
                      label={c.overall_status.replace(/_/g, " ").toUpperCase()}
                    />
                  </td>
                  <td className="text-xs">
                    {c.ptp_number ? (
                      <div>
                        <span className="font-mono font-semibold text-warn">{c.ptp_number}</span>
                        <div className="text-[11px] text-muted">Status: {c.ptp_status}</div>
                      </div>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                  <td className="text-xs text-muted">
                    {c.sop_mode} · Cetak: {c.printed_count}×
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
