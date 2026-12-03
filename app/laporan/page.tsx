import Link from "next/link";
import { redirect } from "next/navigation";
import { FileBarChart2, ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

const MODUL_LAPORAN = [
  { slug: "rkl-rpl", title: "1. Laporan Pengajuan RKL-RPL", desc: "Total pengajuan, status 10 tahap, progres 34 langkah, dan ekspor PDF/Excel/CSV." },
  { slug: "aktivitas-reviewer", title: "2. Laporan Aktivitas Reviewer", desc: "Beban klaim per 4 anggota reviewer, kepatuhan SLA 5 hari, dan berkas dikembalikan." },
  { slug: "kepatuhan-sla", title: "3. Laporan Kepatuhan SLA", desc: "Analisis kepatuhan SLA 5-2-2-10 hari dan skala risiko SOP-BMRTI-06/07." },
  { slug: "revisi-tenant", title: "4. Laporan Revisi Tenant", desc: "Histori putaran revisi, identitas pemeriksa, dan kepatuhan batas 10 hari kerja." },
  { slug: "keputusan", title: "5. Laporan Keputusan & Surat Resmi", desc: "Rekap 5 jenis surat resmi, SK Persetujuan Lingkungan, dan penandatangan." },
  { slug: "wtp-wwtp", title: "6. Laporan Operasional WTP & WWTP", desc: "Konsumsi air bersih WTP, buangan limbah WWTP, dan parameter mutu." },
  { slug: "listrik", title: "7. Laporan Konsumsi Listrik", desc: "Konsumsi listrik kawasan (kWh) dan jumlah tenaga kerja aktual WNI/WNA." },
  { slug: "semesteran", title: "8. Laporan Lingkungan Semesteran", desc: "Kepatuhan pelaporan S2 2026 dan nomor Bukti Lapor Digital." },
  { slug: "checklist-audit", title: "9. Laporan Checklist Audit & PTP", desc: "Ceklis WWTP/WTP/Genset, mode trial run, dan status PTP SOP-BMRTI-09." },
  { slug: "ispu", title: "10. Laporan Monitoring ISPU", desc: "Riwayat indeks kualitas udara kawasan per stasiun dan parameter kritis." },
];

export default async function LaporanIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <AppShell
      user={session}
      eyebrow="Pusat Pelaporan · 10 Modul Standar"
      pageTitle="10 Halaman Laporan Terperinci (PDF, Excel, & CSV)"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODUL_LAPORAN.map((m) => (
          <Link
            key={m.slug}
            href={`/laporan/${m.slug}`}
            className="card hover:border-brand transition-colors flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <FileBarChart2 className="w-5 h-5 text-brand" />
                <ArrowRight className="w-4 h-4 text-muted" />
              </div>
              <h2 className="text-sm font-bold text-ink">{m.title}</h2>
              <p className="text-xs text-muted mt-1">{m.desc}</p>
            </div>
            <div className="font-mono text-[11px] text-brand">Buka Laporan →</div>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
