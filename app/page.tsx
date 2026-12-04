import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  FolderKanban,
  ShieldCheck,
  FileCheck2,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import {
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

  const unreadNotif = store.notifications.filter(
    (n) => n.recipient_user_id === session.id && !n.is_read
  ).length;

  // Ambil data aktual Air Bersih WTP & Air Limbah WWTP dari Supabase (non-demo).
  // Jika sumber data belum terhubung atau belum ada data aktual, tampilkan status belum tersedia.
  let actualWtpM3: number | null = null;
  let actualWwtpM3: number | null = null;
  let utilityPeriodLabel: string | null = null;
  let lastUtilityUpdatedAt: string | null = null;

  if (!isTenant) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: rows } = await supabase
          .from("wwtp_utility_records")
          .select("period_year, period_month, wtp_clean_water_m3, wwtp_wastewater_m3, updated_at")
          .eq("is_demo", false)
          .order("period_year", { ascending: false })
          .order("period_month", { ascending: false })
          .limit(200);

        if (rows && rows.length > 0) {
          const latestYear = rows[0].period_year;
          const latestMonth = rows[0].period_month;
          const periodRows = rows.filter(
            (r) => r.period_year === latestYear && r.period_month === latestMonth
          );

          const wtpValues = periodRows
            .map((r) => r.wtp_clean_water_m3)
            .filter((v): v is number => v !== null && v !== undefined);
          const wwtpValues = periodRows
            .map((r) => r.wwtp_wastewater_m3)
            .filter((v): v is number => v !== null && v !== undefined);

          if (wtpValues.length > 0) {
            actualWtpM3 = wtpValues.reduce((acc, v) => acc + Number(v), 0);
          }
          if (wwtpValues.length > 0) {
            actualWwtpM3 = wwtpValues.reduce((acc, v) => acc + Number(v), 0);
          }

          const monthNames = [
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
            "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
          ];
          const mLabel = monthNames[(latestMonth ?? 1) - 1] || String(latestMonth);
          utilityPeriodLabel = `${mLabel} ${latestYear}`;

          const latestTs = periodRows
            .map((r) => r.updated_at)
            .filter((t): t is string => Boolean(t))
            .sort()
            .at(-1);
          if (latestTs) lastUtilityUpdatedAt = latestTs;
        }
      } catch {
        // Fallback aman: status belum tersedia
      }
    }
  }

  const headline = isTenant
    ? `${submissions.length} pengajuan RKL-RPL Anda · ${semAccepted} Laporan Semester Terbit Bukti Lapor`
    : `${submissions.length} pengajuan RKL-RPL (${openBucket.length} Menunggu Pemeriksaan) · Kepatuhan SLA ${persen(slaPct)}`;

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucket.length}
      eyebrow="Dashboard Utama WWTP & Lingkungan"
      pageTitle={headline}
    >
      {/* KPI Cards (Gaya Kartu KINRA) */}
      <section
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5"
        aria-label="Ringkasan KPI Utama"
      >
        <div className="card p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-brand flex items-center justify-center shrink-0">
              <FolderKanban className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-muted">Pengajuan RKL-RPL</span>
          </div>
          <div className="text-2xl font-bold text-ink mt-3 tnum">{angka(submissions.length)}</div>
          <div className="text-xs text-muted mt-1">
            {activeCount} aktif · {openBucket.length} menunggu pemeriksaan
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-brand flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-muted">Kepatuhan SLA PP</span>
          </div>
          <div className="text-2xl font-bold text-ink mt-3 tnum">{persen(slaPct)}</div>
          <div className="text-xs text-muted mt-1">
            {slaCompliant} dari {submissions.length} berkas sesuai SLA
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-brand flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-muted">Laporan Semester S2 2026</span>
          </div>
          <div className="text-2xl font-bold text-ink mt-3 tnum">
            {semAccepted}/{isTenant ? 1 : store.tenants.length}
          </div>
          <div className="text-xs text-muted mt-1">Terbit Bukti Lapor Digital</div>
        </div>
      </section>

      {/* Tabel Utama Full-Width: Antrean Prioritas RKL-RPL */}
      <section className="card mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              Daftar Pengajuan RKL-RPL Rinci &amp; Antrean Pemeriksaan
            </h2>
            <p className="text-xs text-muted">
              Sumber: wwtp_rkl_submissions · Klik Detail untuk membuka tahapan 16 langkah &amp; aksi verifikasi
            </p>
          </div>
          <Link href="/rkl-rpl" className="btn btn-primary btn-sm">
            <span>Buka Daftar &amp; Filter Lengkap</span>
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

      {/* Strip Ringkasan Operasional Air Bersih WTP & Air Limbah WWTP */}
      {!isTenant && (
        <section className="card p-0 overflow-hidden" aria-label="Ringkasan Operasional WTP dan WWTP">
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] text-xs">
            <div className="px-5 py-4">
              <div className="eyebrow text-[10px]">
                Air Bersih WTP{utilityPeriodLabel ? ` (${utilityPeriodLabel})` : ""}
              </div>
              {actualWtpM3 !== null ? (
                <div className="font-mono text-base font-bold text-ink mt-1">
                  {angka(actualWtpM3)} m³
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-2">
                  <Chip label="Belum tersedia" />
                  <span className="text-[11px] text-muted">Sumber data aktual belum terhubung</span>
                </div>
              )}
            </div>
            <div className="px-5 py-4">
              <div className="eyebrow text-[10px]">
                Air Limbah WWTP{utilityPeriodLabel ? ` (${utilityPeriodLabel})` : ""}
              </div>
              {actualWwtpM3 !== null ? (
                <div className="font-mono text-base font-bold text-ink mt-1">
                  {angka(actualWwtpM3)} m³
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-2">
                  <Chip label="Belum tersedia" />
                  <span className="text-[11px] text-muted">Sumber data aktual belum terhubung</span>
                </div>
              )}
            </div>
          </div>
          <div className="px-5 py-2 border-t border-[var(--line)] bg-[var(--surface-2)]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span>
              Periode pelaporan:{" "}
              <strong className="font-semibold text-ink-2">
                {utilityPeriodLabel || "Belum tersedia"}
              </strong>
            </span>
            <span className="font-mono">
              Pembaruan terakhir:{" "}
              {lastUtilityUpdatedAt
                ? tanggalWib(lastUtilityUpdatedAt, true)
                : tanggalWib(new Date().toISOString(), true)}
            </span>
          </div>
        </section>
      )}
    </AppShell>
  );
}
