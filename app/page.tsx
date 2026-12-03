import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FolderKanban,
  Clock,
  FileCheck2,
  Wind,
  ArrowRight,
  AlertTriangle,
  Building2,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import {
  ISPU_META,
  RKL_STATUS_META,
  SLA_STATUS_META,
  angka,
  persen,
  tanggalWib,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const isTenant = session.role === "tenant";

  const submissions = isTenant
    ? store.submissions.filter((s) => s.tenant_id === session.tenant_id)
    : store.submissions;

  const openBucket = submissions.filter((s) => s.status === "menunggu_reviewer");
  const activeCount = submissions.filter(
    (s) => !["disetujui", "selesai", "ditolak"].includes(s.status)
  ).length;
  const slaCompliant = submissions.filter((s) => s.sla_status !== "sla_terlampaui_10h" && s.sla_status !== "terlambat").length;
  const slaPct = submissions.length > 0 ? (slaCompliant / submissions.length) * 100 : 100;

  const semReports = isTenant
    ? store.semesterReports.filter((r) => r.tenant_id === session.tenant_id)
    : store.semesterReports;
  const semAccepted = semReports.filter((r) => r.status === "diterima_terbit_bukti").length;

  const latestIspu = store.ispuReadings[0];
  const ispuMeta = ISPU_META[latestIspu?.ispu_category || "baik"] || ISPU_META.baik;

  const unreadNotif = store.notifications.filter(
    (n) => n.recipient_user_id === session.id && !n.is_read
  ).length;

  const totalWtp = store.utilityRecords.reduce((acc, r) => acc + r.wtp_clean_water_m3, 0);
  const totalWwtp = store.utilityRecords.reduce((acc, r) => acc + r.wwtp_wastewater_m3, 0);
  const totalKwh = store.utilityRecords.reduce((acc, r) => acc + r.electricity_kwh, 0);
  const flagCount = store.tenants.filter((t) => t.plot_discrepancy_flag).length;

  const headline = isTenant
    ? `${submissions.length} pengajuan RKL-RPL Anda tercatat · Indeks Udara KEK ${latestIspu?.ispu_score ?? "–"} (${ispuMeta.label})`
    : `${submissions.length} pengajuan RKL-RPL (${openBucket.length} di Keranjang OPEN), kepatuhan SLA ${persen(slaPct)}`;

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucket.length}
      eyebrow="Dashboard Utama WWTP & Lingkungan"
      pageTitle={headline}
    >
      {/* 4 KPI Tiles */}
      <section className="tiles mb-6" aria-label="Ringkasan KPI Utama">
        <div className="card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Pengajuan RKL-RPL</span>
            <FolderKanban className="w-4 h-4 text-brand" />
          </div>
          <div className="tile-value text-ink">{angka(submissions.length)}</div>
          <div className="text-xs text-muted">
            {activeCount} dalam proses · {openBucket.length} Keranjang OPEN
          </div>
        </div>

        <div className="card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Kepatuhan SLA PP</span>
            <Clock className="w-4 h-4 text-brand" />
          </div>
          <div className="tile-value text-ink">{persen(slaPct)}</div>
          <div className="text-xs text-muted">
            {slaCompliant} dari {submissions.length} berkas sesuai SLA 5–2–2–10H
          </div>
        </div>

        <div className="card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Laporan Semester S2 2026</span>
            <FileCheck2 className="w-4 h-4 text-brand" />
          </div>
          <div className="tile-value text-ink">
            {semAccepted} / {isTenant ? 1 : store.tenants.length}
          </div>
          <div className="text-xs text-muted">Terbit Bukti Lapor Digital</div>
        </div>

        <div className="card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Kualitas Udara ISPU</span>
            <Wind className="w-4 h-4 text-brand" />
          </div>
          <div className="flex items-center gap-3">
            <span className="tile-value text-ink">{latestIspu ? angka(latestIspu.ispu_score) : "–"}</span>
            <Chip tone={ispuMeta.tone} label={ispuMeta.label} />
          </div>
          <div className="text-xs text-muted">
            {latestIspu?.station_code} · Uji Manual DEMO ({latestIspu?.critical_parameter})
          </div>
        </div>
      </section>

      {/* Grid 2 Kolom: Antrean Prioritas & Utilitas Kawasan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Antrean Prioritas RKL-RPL &amp; Keranjang Review
              </h2>
              <p className="text-xs text-muted">
                Sumber: wwtp_rkl_submissions (Dataset DEMO konsisten 10 status)
              </p>
            </div>
            <Link href="/rkl-rpl" className="btn btn-secondary btn-sm">
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No. Register</th>
                  <th>Tenant</th>
                  <th>Tahapan</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {submissions.slice(0, 6).map((s) => {
                  const st = RKL_STATUS_META[s.status];
                  const sla = SLA_STATUS_META[s.sla_status];
                  return (
                    <tr key={s.id}>
                      <td className="font-mono text-xs font-semibold text-brand">
                        {s.register_number}
                      </td>
                      <td>
                        <div className="font-semibold text-ink text-xs">{s.tenant_name}</div>
                        <div className="text-[11px] text-muted truncate max-w-[220px]">
                          {s.project_title}
                        </div>
                      </td>
                      <td className="font-mono text-xs tnum">
                        {s.current_step_number}/34 ({s.progress_percent}%)
                      </td>
                      <td>
                        <Chip tone={st.tone} label={st.label} />
                      </td>
                      <td>
                        <Chip tone={sla.tone} label={sla.label} />
                      </td>
                      <td>
                        <Link href={`/rkl-rpl/${s.id}`} className="text-xs font-semibold text-brand hover:underline">
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          {!isTenant && (
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-ink">Rekap Utilitas Nov 2026</h2>
                <Building2 className="w-4 h-4 text-brand" />
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-[var(--line)]">
                  <span className="text-muted">Air Bersih (WTP)</span>
                  <strong className="font-mono tnum text-ink">{angka(totalWtp)} m³</strong>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-[var(--line)]">
                  <span className="text-muted">Air Limbah (WWTP)</span>
                  <strong className="font-mono tnum text-ink">{angka(totalWwtp)} m³</strong>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-[var(--line)]">
                  <span className="text-muted">Konsumsi Listrik</span>
                  <strong className="font-mono tnum text-ink">{angka(totalKwh)} kWh</strong>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-muted">Flag Selisih Kavling</span>
                  <Chip tone={flagCount > 0 ? "warn" : "good"} label={`${flagCount} Tenant`} />
                </div>
              </div>
              <p className="text-[11px] text-muted mt-3">
                Sumber: Rekap_DEMO_IPAL_Nov2026.xlsx
              </p>
            </div>
          )}

          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-ink">Status Integrasi &amp; SOP</h2>
              <AlertTriangle className="w-4 h-4 text-warn" />
            </div>
            <ul className="space-y-2 text-xs text-ink-2">
              <li className="flex items-center justify-between">
                <span>Checklist Audit (SOP-BMRTI-09)</span>
                <Chip tone="warn" label="1 PTP Terbuka" />
              </li>
              <li className="flex items-center justify-between">
                <span>Arsip OneDrive (TBD-20)</span>
                <Chip tone="info" label="Siap Konfigurasi" />
              </li>
              <li className="flex items-center justify-between">
                <span>Sensor IoT ISPU (TBD-19)</span>
                <Chip tone="info" label="Mode Fallback" />
              </li>
              <li className="flex items-center justify-between">
                <span>Pembaruan Terakhir</span>
                <span className="font-mono text-[11px] text-muted">
                  {tanggalWib(new Date().toISOString(), true)}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
