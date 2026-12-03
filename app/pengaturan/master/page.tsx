import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";

export const dynamic = "force-dynamic";

export default async function MasterPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["superadmin_it", "bmrti_it", "kasubag_ipal"].includes(session.role)) redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Konfigurasi Sistem · Master Data"
      pageTitle="Konfigurasi 10 Status RKL-RPL, 5 Template Surat, & Master 34 Langkah"
    >
      <div className="space-y-6">
        <div className="card">
          <h2 className="text-base font-bold text-ink mb-3">Konfigurasi 10 Status Resmi RKL-RPL</h2>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Kode Status</th>
                  <th>Label Tampilan</th>
                  <th>Deskripsi</th>
                  <th>Terminal</th>
                </tr>
              </thead>
              <tbody>
                {store.statusConfigs.map((sc) => (
                  <tr key={sc.status_code}>
                    <td className="font-mono text-xs">{sc.sort_order}</td>
                    <td className="font-mono text-xs text-brand">{sc.status_code}</td>
                    <td>
                      <Chip tone={sc.chip_tone} label={sc.display_label} />
                    </td>
                    <td className="text-xs text-muted">{sc.description}</td>
                    <td className="font-mono text-xs">{sc.is_terminal ? "Ya" : "Tidak"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 className="text-base font-bold text-ink mb-3">Master 5 Template Surat Resmi (TBD-13)</h2>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Template</th>
                  <th>Pola Nomor (Konfigurabel)</th>
                  <th>Versi</th>
                  <th>Penandatangan Default</th>
                </tr>
              </thead>
              <tbody>
                {store.letterTemplates.map((t) => (
                  <tr key={t.id}>
                    <td className="font-mono text-xs text-brand">{t.template_code}</td>
                    <td className="text-xs font-semibold text-ink">{t.template_name}</td>
                    <td className="font-mono text-[11px] text-muted">{t.number_pattern}</td>
                    <td className="font-mono text-xs">{t.version_code}</td>
                    <td className="font-mono text-xs">{t.default_signatory_role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
