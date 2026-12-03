import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { ROLE_LABELS } from "@/lib/format";
import type { UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PenggunaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["superadmin_it", "bmrti_it"].includes(session.role)) redirect("/");

  const admin = getSupabaseAdmin();
  const { data: users } = admin
    ? await admin
        .from("wwtp_users")
        .select("id, nik_sap, email, login_identifier, full_name, role, unit_kerja, is_rkl_reviewer, is_active")
        .order("role", { ascending: true })
    : { data: [] };

  const list = users || [];

  return (
    <AppShell
      user={session}
      eyebrow="SOP-BMRTI-04 · Manajemen Hak Akses"
      pageTitle="Daftar Akun Pengguna (Supabase Auth & 9 Role)"
    >
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Nama Lengkap</th>
                <th>Login Identifier (NIK SAP / Email)</th>
                <th>Role Sistem</th>
                <th>Unit Kerja / Perusahaan</th>
                <th>Reviewer</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td className="text-xs font-semibold text-ink">{u.full_name}</td>
                  <td className="font-mono text-xs text-brand">{u.login_identifier}</td>
                  <td>
                    <Chip tone="info" label={ROLE_LABELS[u.role as UserRole] || u.role} />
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
