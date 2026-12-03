import Link from "next/link";
import { redirect } from "next/navigation";
import { Printer } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { LETTER_TYPE_LABELS, tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SuratResmiPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const letters =
    session.role === "tenant"
      ? store.letters.filter((l) => l.tenant_id === session.tenant_id && l.status === "terbit")
      : store.letters;

  return (
    <AppShell
      user={session}
      eyebrow="Administrasi Surat Resmi · SOP-BMRTI-03 & 08"
      pageTitle="5 Jenis Surat Resmi Lingkungan Hidup PT KINRA"
    >
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Daftar Surat Resmi Terdaftar</h2>
            <p className="text-xs text-muted">
              Undangan Sidang, Permintaan Perbaikan, Pemberitahuan, Berita Acara, &amp; Surat Keputusan (Format nomor dinas DEMO — TBD-13)
            </p>
          </div>
          <Chip tone="info" label={`${letters.length} Surat Tersedia`} />
        </div>

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>No. Surat (DEMO)</th>
                <th>Jenis Surat</th>
                <th>Tenant &amp; Perihal</th>
                <th>Tanggal</th>
                <th>Penandatangan</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {letters.map((l) => (
                <tr key={l.id}>
                  <td className="font-mono text-xs font-semibold text-brand">{l.letter_number}</td>
                  <td>
                    <Chip tone="brand" label={LETTER_TYPE_LABELS[l.letter_type]} />
                  </td>
                  <td>
                    <div className="text-xs font-semibold text-ink">{l.tenant_name}</div>
                    <div className="text-[11px] text-muted max-w-[280px] truncate">{l.subject}</div>
                  </td>
                  <td className="text-xs whitespace-nowrap">{tanggalWib(l.letter_date)}</td>
                  <td>
                    <div className="text-xs font-medium text-ink">{l.signatory_name_snapshot}</div>
                    <div className="text-[11px] text-muted">{l.signatory_title_snapshot}</div>
                  </td>
                  <td>
                    <Chip tone={l.status === "terbit" ? "good" : "warn"} label={l.status.toUpperCase()} />
                  </td>
                  <td>
                    <Link href={`/surat-resmi/${l.id}/pratinjau`} className="btn btn-primary btn-sm">
                      <Printer className="w-3.5 h-3.5" />
                      <span>Pratinjau / PDF</span>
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
