import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { ROLE_LABELS } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PenggunaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["superadmin_it", "bmrti_it"].includes(session.role)) redirect("/");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="SOP-BMRTI-04 · Manajemen Hak Akses"
      pageTitle="Daftar 16 Akun Pengguna (9 Role) & Review Berkala Hak Akses"
    >
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Lengkap</th>
                <th>Login Identifier (NIK SAP / Email)</th>
                <th>Role Sistem</th>
                <th>Unit Kerja / Perusahaan</th>
                <th>Reviewer</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {store.users.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono text-xs text-muted">{u.code}</td>
                  <td className="text-xs font-semibold text-ink">
                    {u.full_name}
                    {u.is_demo && <span className="ml-1.5 text-[10px] font-mono text-warn">[DEMO]</span>}
                  </td>
                  <td className="font-mono text-xs text-brand">{u.login_identifier}</td>
                  <td>
                    <Chip tone="info" label={ROLE_LABELS[u.role]} />
                  </td>
                  <td className="text-xs text-muted">{u.unit_kerja}</td>
                  <td>
                    <Chip tone={u.is_rkl_reviewer ? "good" : "na"} label={u.is_rkl_reviewer ? "Ya" : "Tidak"} />
                  </td>
                  <td>
                    <Chip tone={u.is_active ? "good" : "crit"} label={u.is_active ? "Aktif" : "Nonaktif"} />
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
