import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { AppShell } from "@/components/shell/AppShell";
import { PenggunaTableClient } from "@/components/pengguna/PenggunaTableClient";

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
      <PenggunaTableClient rows={list} />
    </AppShell>
  );
}
