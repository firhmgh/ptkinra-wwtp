import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FolderKanban, Clock, RotateCcw, CheckCircle2 } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { canAccessRoute } from "@/lib/auth/rbac";
import { listSubmissions, type RklRow } from "@/lib/server/rkl-repo";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { angka, tanggalWib } from "@/lib/format";
import { rklStatusMeta } from "@/lib/rkl-ui";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const isTenant = session.role === "tenant";
  const canSeeRkl = canAccessRoute(session.role, "/rkl-rpl");

  let rows: RklRow[] = [];
  let loadError: string | null = null;
  if (canSeeRkl) {
    try {
      rows = await listSubmissions(session);
    } catch (e) {
      loadError = e instanceof Error ? e.message : "Gagal memuat data.";
    }
  }

  const waiting = rows.filter((r) => ["menunggu_reviewer", "sedang_diperiksa", "revisi_dikirim"].includes(r.status)).length;
  const returned = rows.filter((r) => r.status === "perlu_perbaikan").length;
  const accepted = rows.filter((r) => r.status === "disetujui").length;

  const cards = [
    { icon: FolderKanban, label: isTenant ? "Pengajuan Saya" : "Total Pengajuan", value: rows.length, hint: "Seluruh dokumen RKL-RPL" },
    { icon: Clock, label: "Dalam Pemeriksaan", value: waiting, hint: "Menunggu / sedang diperiksa reviewer" },
    { icon: RotateCcw, label: "Dikembalikan", value: returned, hint: isTenant ? "Perlu Anda perbaiki & unggah ulang" : "Menunggu perbaikan Tenant" },
    { icon: CheckCircle2, label: "Diterima", value: accepted, hint: "Dokumen dinyatakan sesuai" },
  ];

  return (
    <AppShell
      user={session}
      eyebrow="Dashboard WWTP PT KINRA"
      pageTitle={isTenant ? `Selamat datang, ${session.full_name}` : "Ringkasan Pemeriksaan RKL-RPL"}
    >
      {loadError && <div className="card mb-4 text-xs font-semibold text-[var(--txt-bad)]">{loadError}</div>}

      {canSeeRkl ? (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5" aria-label="Ringkasan">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className="card p-5 flex flex-col justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[10px] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-brand flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold text-muted">{c.label}</span>
                  </div>
                  <div className="text-2xl font-bold text-ink mt-3 tnum">{angka(c.value)}</div>
                  <div className="text-xs text-muted mt-1">{c.hint}</div>
                </div>
              );
            })}
          </section>

          <section className="card">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-bold text-ink">Pengajuan Terbaru</h2>
              <Link href="/rkl-rpl" className="btn btn-primary btn-sm">
                <span>Lihat Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>No. Register</th>
                    {!isTenant && <th>Tenant</th>}
                    <th>Judul Kegiatan</th>
                    <th>Tgl Pengajuan</th>
                    <th>Reviewer</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={isTenant ? 6 : 7} className="text-center text-xs text-muted py-6">
                        Belum ada pengajuan RKL-RPL.
                      </td>
                    </tr>
                  ) : (
                    rows.slice(0, 8).map((s) => {
                      const st = rklStatusMeta(s.status);
                      return (
                        <tr key={s.id}>
                          <td className="font-mono text-xs font-semibold text-brand whitespace-nowrap">{s.register_number}</td>
                          {!isTenant && <td className="text-xs font-semibold text-ink whitespace-nowrap">{s.tenant_name}</td>}
                          <td className="text-xs text-ink-2 max-w-[300px] truncate">{s.project_title}</td>
                          <td className="text-xs whitespace-nowrap">{tanggalWib(s.submitted_at, true)}</td>
                          <td className="text-xs text-muted whitespace-nowrap">{s.locked_by_name || "Belum diperiksa"}</td>
                          <td><Chip tone={st.tone} label={st.label} /></td>
                          <td>
                            <Link href={`/rkl-rpl/${encodeURIComponent(s.register_number)}`} className="btn btn-secondary btn-sm">Detail</Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <div className="card text-sm text-ink-2">
          Gunakan menu di sidebar untuk mengakses fitur sesuai peran akun Anda.
        </div>
      )}
    </AppShell>
  );
}
