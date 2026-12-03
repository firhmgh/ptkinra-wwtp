import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { formatBytes, tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ArsipDokumenPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const docs =
    session.role === "tenant"
      ? store.documents.filter((d) => d.tenant_id === session.tenant_id)
      : store.documents;

  return (
    <AppShell
      user={session}
      eyebrow="Manajemen Dokumen Besar · SOP-BMRTI-08 & OneDrive (TBD-20)"
      pageTitle="Repositori Dokumen, Versi Zero-Deletion, & Tautan Arsip OneDrive"
    >
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Nama Berkas</th>
                <th>Tenant</th>
                <th>Versi &amp; Cap SOP-BMRTI-08</th>
                <th className="num">Ukuran Asli</th>
                <th className="num">Terkompresi</th>
                <th>Status Storage / OneDrive</th>
                <th>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold text-xs text-ink">{d.original_filename}</td>
                  <td className="text-xs text-muted">{d.tenant_name || "Internal"}</td>
                  <td>
                    <Chip
                      tone={d.control_stamp === "KADALUARSA" ? "na" : "good"}
                      label={`v${d.version_number} · ${d.control_stamp}`}
                    />
                  </td>
                  <td className="num">{formatBytes(d.original_size_bytes)}</td>
                  <td className="num">{formatBytes(d.compressed_size_bytes)}</td>
                  <td>
                    <Chip
                      tone={d.storage_status === "archived_onedrive" ? "brand" : "info"}
                      label={d.storage_status.replace(/_/g, " ").toUpperCase()}
                    />
                  </td>
                  <td className="text-xs">{tanggalWib(d.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
