import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AuditTrailPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "tenant" || session.role === "pemasaran") redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Tata Kelola Audit · Append-Only Immutable"
      pageTitle="Audit Trail Permanen & Riwayat Perubahan Sistem"
    >
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th>
                <th>Waktu (WIB)</th>
                <th>Aktor</th>
                <th>Role</th>
                <th>Kode Aksi</th>
                <th>Entitas</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {store.auditLogs.map((a) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs text-muted">#{a.id}</td>
                  <td className="text-xs whitespace-nowrap">{tanggalWib(a.occurred_at, true)}</td>
                  <td>
                    <div className="text-xs font-semibold text-ink">{a.actor_name}</div>
                    <div className="font-mono text-[10.5px] text-muted">{a.actor_identifier}</div>
                  </td>
                  <td className="font-mono text-xs">{a.actor_role}</td>
                  <td>
                    <Chip tone="brand" label={a.action_code} />
                  </td>
                  <td className="font-mono text-xs text-muted">
                    {a.entity_type} {a.entity_id ? `(${a.entity_id})` : ""}
                  </td>
                  <td className="font-mono text-xs text-muted">{a.ip_address || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
