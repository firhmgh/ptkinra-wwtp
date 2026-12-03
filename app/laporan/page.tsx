import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";

export const dynamic = "force-dynamic";

const MODUL_LAPORAN = [
  { no: "01", slug: "rkl-rpl", kategori: "RKL-RPL", title: "Laporan Pengajuan RKL-RPL", desc: "Total pengajuan, status 10 tahap, progres 34 langkah, dan ekspor PDF/Excel/CSV." },
  { no: "02", slug: "aktivitas-reviewer", kategori: "RKL-RPL", title: "Laporan Aktivitas Reviewer", desc: "Beban klaim per 4 anggota reviewer, kepatuhan SLA 5 hari, dan berkas dikembalikan." },
  { no: "03", slug: "kepatuhan-sla", kategori: "SLA & Risiko", title: "Laporan Kepatuhan SLA", desc: "Analisis kepatuhan SLA 5-2-2-10 hari dan skala risiko SOP-BMRTI-06/07." },
  { no: "04", slug: "revisi-tenant", kategori: "RKL-RPL", title: "Laporan Revisi Tenant", desc: "Histori putaran revisi, identitas pemeriksa, dan kepatuhan batas 10 hari kerja." },
  { no: "05", slug: "keputusan", kategori: "Surat Resmi", title: "Laporan Keputusan & Surat Resmi", desc: "Rekap 5 jenis surat resmi, SK Persetujuan Lingkungan, dan penandatangan." },
  { no: "06", slug: "wtp-wwtp", kategori: "Utilitas", title: "Laporan Operasional WTP & WWTP", desc: "Konsumsi air bersih WTP, buangan limbah WWTP, dan parameter mutu." },
  { no: "07", slug: "listrik", kategori: "Utilitas", title: "Laporan Konsumsi Listrik", desc: "Konsumsi listrik kawasan (kWh) dan jumlah tenaga kerja aktual WNI/WNA." },
  { no: "08", slug: "semesteran", kategori: "Kepatuhan", title: "Laporan Lingkungan Semesteran", desc: "Kepatuhan pelaporan S2 2026 dan nomor Bukti Lapor Digital." },
  { no: "09", slug: "checklist-audit", kategori: "Audit & PTP", title: "Laporan Checklist Audit & PTP", desc: "Ceklis WWTP/WTP/Genset, mode trial run, dan status PTP SOP-BMRTI-09." },
  { no: "10", slug: "ispu", kategori: "Lingkungan", title: "Laporan Monitoring ISPU", desc: "Riwayat indeks kualitas udara kawasan per stasiun dan parameter kritis." },
];

export default async function LaporanIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <AppShell
      user={session}
      eyebrow="Pusat Pelaporan · 10 Modul Standar"
      pageTitle="10 Halaman Laporan Terperinci (Pratinjau & Ekspor PDF, Excel, CSV)"
    >
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>No</th>
                <th>Kategori</th>
                <th>Nama Laporan</th>
                <th>Cakupan Analitik</th>
                <th>Format Ekspor</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {MODUL_LAPORAN.map((m) => (
                <tr key={m.slug}>
                  <td className="font-mono text-xs text-muted">{m.no}</td>
                  <td>
                    <Chip tone="brand" label={m.kategori} />
                  </td>
                  <td className="font-semibold text-xs text-ink whitespace-nowrap">{m.title}</td>
                  <td className="text-xs text-muted">{m.desc}</td>
                  <td className="font-mono text-[11px] text-muted whitespace-nowrap">PDF · XLSX · CSV</td>
                  <td>
                    <Link href={`/laporan/${m.slug}`} className="btn btn-primary btn-sm">
                      <span>Buka</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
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
