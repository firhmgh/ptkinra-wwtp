import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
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
  const slaCompliant = submissions.filter(
    (s) => s.sla_status !== "sla_terlampaui_10h" && s.sla_status !== "terlambat"
  ).length;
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
    ? `${submissions.length} pengajuan RKL-RPL Anda · Indeks Udara KEK ${latestIspu?.ispu_score ?? "–"} (${ispuMeta.label})`
    : `${submissions.length} pengajuan RKL-RPL (${openBucket.length} di Keranjang OPEN) · Kepatuhan SLA ${persen(slaPct)}`;

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucket.length}
      eyebrow="Dashboard Utama WWTP & Lingkungan"
      pageTitle={headline}
    >
      {/* Strip KPI Horizontal 1 Baris */}
      <section
        className="card p-0 mb-5 overflow-x-auto"
        aria-label="Ringkasan KPI Utama"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)]">
          <div className="px-5 py-4">
            <div className="eyebrow">Pengajuan RKL-RPL</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tile-value text-ink">{angka(submissions.length)}</span>
              <span className="text-xs text-muted">{activeCount} aktif · {openBucket.length} OPEN</span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="eyebrow">Kepatuhan SLA PP</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tile-value text-ink">{persen(slaPct)}</span>
              <span className="text-xs text-muted">{slaCompliant}/{submissions.length} sesuai SLA</span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="eyebrow">Laporan Semester S2 2026</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tile-value text-ink">
                {semAccepted}/{isTenant ? 1 : store.tenants.length}
              </span>
              <span className="text-xs text-muted">Terbit Bukti Lapor</span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="eyebrow">Kualitas Udara ISPU</div>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="tile-value text-ink">
                {latestIspu ? angka(latestIspu.ispu_score) : "–"}
              </span>
              <Chip tone={ispuMeta.tone} label={ispuMeta.label} />
            </div>
          </div>
        </div>
      </section>

      {/* Tabel Utama Full-Width: Antrean Prioritas RKL-RPL */}
      <section className="card mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              Daftar Pengajuan RKL-RPL Rinci &amp; Antrean Keranjang Review
            </h2>
            <p className="text-xs text-muted">
              Sumber: wwtp_rkl_submissions · Klik Detail untuk membuka matriks 34 langkah &amp; aksi verifikasi
            </p>
          </div>
          <Link href="/rkl-rpl" className="btn btn-primary btn-sm">
            <span>Buka Keranjang &amp; Filter Lengkap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>No. Register</th>
                <th>Tenant</th>
                <th>Judul Kegiatan</th>
                <th>Tahapan</th>
                <th>Reviewer</th>
                <th>Status</th>
                <th>SLA</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {submissions.slice(0, 8).map((s) => {
                const st = RKL_STATUS_META[s.status];
                const sla = SLA_STATUS_META[s.sla_status];
                return (
                  <tr key={s.id}>
                    <td className="font-mono text-xs font-semibold text-brand whitespace-nowrap">
                      {s.register_number}
                    </td>
                    <td className="text-xs font-semibold text-ink whitespace-nowrap">
                      {s.tenant_name}
                    </td>
                    <td className="text-xs text-ink-2 max-w-[300px] truncate">
                      {s.project_title}
                    </td>
                    <td className="font-mono text-xs tnum whitespace-nowrap">
                      {s.current_step_number}/16 ({s.progress_percent}%)
                    </td>
                    <td className="text-xs text-muted whitespace-nowrap">
                      {s.locked_by_name || "Belum diklaim"}
                    </td>
                    <td>
                      <Chip tone={st.tone} label={st.label} />
                    </td>
                    <td>
                      <Chip tone={sla.tone} label={sla.label} />
                    </td>
                    <td>
                      <Link
                        href={`/rkl-rpl/${s.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Strip Ringkasan Horizontal Utilitas & Status Operasional */}
      {!isTenant && (
        <section className="card p-0 overflow-x-auto">
          <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)] text-xs">
            <div className="px-4 py-3.5">
              <div className="eyebrow text-[10px]">Air Bersih WTP (Nov 2026)</div>
              <div className="font-mono text-sm font-bold text-ink mt-1">{angka(totalWtp)} m³</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="eyebrow text-[10px]">Air Limbah WWTP (Nov 2026)</div>
              <div className="font-mono text-sm font-bold text-ink mt-1">{angka(totalWwtp)} m³</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="eyebrow text-[10px]">Konsumsi Listrik</div>
              <div className="font-mono text-sm font-bold text-ink mt-1">{angka(totalKwh)} kWh</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="eyebrow text-[10px]">Flag Selisih Kavling</div>
              <div className="mt-1">
                <Chip tone={flagCount > 0 ? "warn" : "good"} label={`${flagCount} Tenant (BPMPJ)`} />
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="eyebrow text-[10px]">Pembaruan Terakhir</div>
              <div className="font-mono text-xs text-muted mt-1.5">
                {tanggalWib(new Date().toISOString(), true)}
              </div>
            </div>
          </div>
        </section>
      )}
    </AppShell>
  );
}
