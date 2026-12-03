/**
 * Script Provisioning Akun Awal ke Supabase Authentication Users & public.wwtp_users
 * Menjalankan: npx tsx scripts/provision-supabase-users.ts
 * Keamanan: Menggunakan SUPABASE_SERVICE_ROLE_KEY & INITIAL_DEFAULT_PASSWORD dari .env.local
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { hashPassword } from "../lib/auth/password";

// Muat .env.local secara manual tanpa dependensi tambahan
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const INITIAL_PASSWORD = process.env.INITIAL_DEFAULT_PASSWORD;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ANON_KEY || !INITIAL_PASSWORD) {
  console.error("ERROR: Pastikan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, dan INITIAL_DEFAULT_PASSWORD terisi di .env.local");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const TENANTS: Array<Record<string, unknown>> = [
  {
    tenant_code: "TNT-SMK-01",
    company_name: "PT Unilever Oleochemical Indonesia",
    short_name: "Unilever Oleochemical",
    operational_status: "beroperasi",
    marketing_area_ha: 75,
    marketing_plot_count: 19,
    plot_discrepancy_flag: false,
    plot_discrepancy_note: null,
    planned_wtp_m3_month: 45000,
    planned_wwtp_m3_month: 35000,
    planned_electricity_kwh: 2000000,
    planned_emission_summary: "Boiler biomassa & gas alam; uji emisi berkala tiap 6 bulan",
    planned_employees_total: 650,
    actual_employees_wni: 620,
    actual_employees_wna: 12,
    actual_data_period: "2026-11",
    pic_name: "Budi Santoso",
    pic_email: "hse@unilever-smk.example",
  },
  {
    tenant_code: "TNT-SMK-02",
    company_name: "PT Basic International Sumatera",
    short_name: "Basic International Sumatera",
    operational_status: "beroperasi",
    marketing_area_ha: 72,
    marketing_plot_count: 25,
    plot_discrepancy_flag: true,
    plot_discrepancy_note: "Selisih data luasan 72 Ha (perjanjian) vs 100 Ha (estimasi lapangan). Menunggu validasi BPMPJ.",
    planned_wtp_m3_month: 30000,
    planned_wwtp_m3_month: 24000,
    planned_electricity_kwh: 1200000,
    planned_emission_summary: "Cerobong boiler pengolahan turunan sawit",
    planned_employees_total: 450,
    actual_employees_wni: 410,
    actual_employees_wna: 8,
    actual_data_period: "2026-11",
    pic_name: "Hendra Wijaya",
    pic_email: "env@basic-sumatera.example",
  },
  {
    tenant_code: "TNT-SMK-03",
    company_name: "PT Industri Nabati Lestari",
    short_name: "Industri Nabati Lestari",
    operational_status: "beroperasi",
    marketing_area_ha: 31,
    marketing_plot_count: 8,
    plot_discrepancy_flag: false,
    plot_discrepancy_note: null,
    planned_wtp_m3_month: 22000,
    planned_wwtp_m3_month: 16500,
    planned_electricity_kwh: 950000,
    planned_emission_summary: "Refinery CPO & fraksinasi; baku mutu udara ambien terjaga",
    planned_employees_total: 320,
    actual_employees_wni: 305,
    actual_employees_wna: 2,
    actual_data_period: "2026-11",
    pic_name: "Siti Rahmawati",
    pic_email: "she@inl-seimangkei.example",
  },
  {
    tenant_code: "TNT-SMK-04",
    company_name: "PT Excel Lifecare",
    short_name: "Excel Lifecare",
    operational_status: "konstruksi",
    marketing_area_ha: 50,
    marketing_plot_count: 12,
    plot_discrepancy_flag: true,
    plot_discrepancy_note: "Sistem pemasaran mencatat 50 Ha, realisasi konstruksi lapangan 25 Ha. Perlu konfirmasi BPMPJ.",
    planned_wtp_m3_month: 8500,
    planned_wwtp_m3_month: 6000,
    planned_electricity_kwh: 450000,
    planned_emission_summary: "Tahap konstruksi pabrik peralatan medis",
    planned_employees_total: 250,
    actual_employees_wni: 85,
    actual_employees_wna: 3,
    actual_data_period: "2026-11",
    pic_name: "Daniel Halim",
    pic_email: "project@excellifecare.example",
  },
];

interface SeedUser {
  login_identifier: string;
  nik_sap: string | null;
  email: string;
  account_type: "internal" | "tenant";
  tenant_code?: string;
  full_name: string;
  unit_kerja: string;
  jabatan: string;
  role: string;
  is_rkl_reviewer: boolean;
}

const USERS: SeedUser[] = [
  { login_identifier: "99000001", nik_sap: "99000001", email: "99000001@internal.kinra-wwtp.local", account_type: "internal", full_name: "Superadmin TI KINRA", unit_kerja: "BMRTI — Teknologi Informasi", jabatan: "Super Administrator Sistem TI", role: "superadmin_it", is_rkl_reviewer: false },
  { login_identifier: "3023255", nik_sap: "3023255", email: "3023255@internal.kinra-wwtp.local", account_type: "internal", full_name: "M Indra Utama", unit_kerja: "BMRTI — Manajemen Risiko & TI", jabatan: "Kepala Bagian Manajemen Risiko & TI", role: "bmrti_it", is_rkl_reviewer: false },
  { login_identifier: "22000142", nik_sap: "22000142", email: "22000142@internal.kinra-wwtp.local", account_type: "internal", full_name: "Rizky Delianngi", unit_kerja: "BMRTI — Teknologi Informasi", jabatan: "Staf Pengembangan TI", role: "bmrti_it", is_rkl_reviewer: false },
  { login_identifier: "888", nik_sap: "888", email: "888@internal.kinra-wwtp.local", account_type: "internal", full_name: "Maghfirah", unit_kerja: "BMRTI — Teknologi Informasi", jabatan: "Staf Pengembangan TI", role: "bmrti_it", is_rkl_reviewer: false },
  { login_identifier: "22000016", nik_sap: "22000016", email: "22000016@internal.kinra-wwtp.local", account_type: "internal", full_name: "Asrul Hakim Matondang", unit_kerja: "BAPRK — Sub Bagian IPAL", jabatan: "Kepala Sub Bagian IPAL", role: "kasubag_ipal", is_rkl_reviewer: true },
  { login_identifier: "22000019", nik_sap: "22000019", email: "22000019@internal.kinra-wwtp.local", account_type: "internal", full_name: "Ananda S. Lubis", unit_kerja: "BMEFP — Sub Bagian Fasilitas", jabatan: "Kepala Sub Bagian Fasilitas", role: "reviewer", is_rkl_reviewer: true },
  { login_identifier: "22000037", nik_sap: "22000037", email: "22000037@internal.kinra-wwtp.local", account_type: "internal", full_name: "Arie Satrya Yus", unit_kerja: "BAPRK — Sub Bagian IPAL", jabatan: "Supervisor IPAL", role: "reviewer", is_rkl_reviewer: true },
  { login_identifier: "99000008", nik_sap: "99000008", email: "99000008@internal.kinra-wwtp.local", account_type: "internal", full_name: "Tata Pratama", unit_kerja: "BAPRK — Tim Ad Hoc RKL-RPL", jabatan: "Anggota Tim Pemeriksa RKL-RPL", role: "reviewer", is_rkl_reviewer: true },
  { login_identifier: "22000015", nik_sap: "22000015", email: "22000015@internal.kinra-wwtp.local", account_type: "internal", full_name: "Tahan Franciskus Sianturi", unit_kerja: "BAPRK — Produksi Kawasan", jabatan: "Kepala Bagian Produksi Kawasan (Ketua Tim)", role: "ketua_tim", is_rkl_reviewer: false },
  { login_identifier: "22000005", nik_sap: "22000005", email: "22000005@internal.kinra-wwtp.local", account_type: "internal", full_name: "Alwin Abdi", unit_kerja: "Direksi PT KINRA", jabatan: "Direktur", role: "manajemen", is_rkl_reviewer: false },
  { login_identifier: "99000011", nik_sap: "99000011", email: "99000011@internal.kinra-wwtp.local", account_type: "internal", full_name: "PIC Validasi Pemasaran", unit_kerja: "BPMPJ — Pemasaran & Penjualan", jabatan: "Staf / Kasubag Pemasaran", role: "pemasaran", is_rkl_reviewer: false },
  { login_identifier: "99000012", nik_sap: "99000012", email: "99000012@internal.kinra-wwtp.local", account_type: "internal", full_name: "Auditor Internal SPI", unit_kerja: "BASPI — Satuan Pengawasan Internal", jabatan: "Auditor Internal SPI", role: "spi", is_rkl_reviewer: false },
  { login_identifier: "hse@unilever-smk.example", nik_sap: null, email: "hse@unilever-smk.example", account_type: "tenant", tenant_code: "TNT-SMK-01", full_name: "Budi Santoso", unit_kerja: "PT Unilever Oleochemical Indonesia", jabatan: "HSE & Environment Manager", role: "tenant", is_rkl_reviewer: false },
  { login_identifier: "env@basic-sumatera.example", nik_sap: null, email: "env@basic-sumatera.example", account_type: "tenant", tenant_code: "TNT-SMK-02", full_name: "Hendra Wijaya", unit_kerja: "PT Basic International Sumatera", jabatan: "Environmental Compliance Lead", role: "tenant", is_rkl_reviewer: false },
  { login_identifier: "she@inl-seimangkei.example", nik_sap: null, email: "she@inl-seimangkei.example", account_type: "tenant", tenant_code: "TNT-SMK-03", full_name: "Siti Rahmawati", unit_kerja: "PT Industri Nabati Lestari", jabatan: "SHE Officer", role: "tenant", is_rkl_reviewer: false },
  { login_identifier: "project@excellifecare.example", nik_sap: null, email: "project@excellifecare.example", account_type: "tenant", tenant_code: "TNT-SMK-04", full_name: "Daniel Halim", unit_kerja: "PT Excel Lifecare", jabatan: "Project & Environment Coordinator", role: "tenant", is_rkl_reviewer: false },
];

async function main() {
  console.log("=== 1. Provisioning Master Tenant di public.wwtp_tenants ===");
  const tenantIdMap = new Map<string, string>();
  for (const t of TENANTS) {
    const { data, error } = await admin
      .from("wwtp_tenants")
      .upsert(t, { onConflict: "tenant_code" })
      .select("id, tenant_code")
      .single();
    if (error) throw new Error(`Gagal upsert tenant ${t.tenant_code}: ${error.message}`);
    tenantIdMap.set(data.tenant_code, data.id);
  }
  console.log(`OK: ${tenantIdMap.size} tenant tersedia.`);

  console.log("=== 2. Provisioning 16 Akun (9 Role) ke Supabase Auth & public.wwtp_users ===");
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (listErr) throw new Error(`Gagal list auth.users: ${listErr.message}`);
  const existingByEmail = new Map(
    (listData?.users || []).map((u) => [(u.email || "").toLowerCase(), u])
  );

  let createdCount = 0;
  let updatedCount = 0;

  for (const u of USERS) {
    const authEmail = u.email.toLowerCase();
    let authUser = existingByEmail.get(authEmail);

    if (!authUser) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: authEmail,
        password: INITIAL_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: u.full_name,
          role: u.role,
          nik_sap: u.nik_sap,
          login_identifier: u.login_identifier,
        },
      });
      if (createErr || !created.user) {
        throw new Error(`Gagal createUser ${authEmail}: ${createErr?.message}`);
      }
      authUser = created.user;
      createdCount++;
    } else {
      updatedCount++;
    }

    const tenantId = u.tenant_code ? tenantIdMap.get(u.tenant_code) || null : null;
    const { error: upsertErr } = await admin.from("wwtp_users").upsert(
      {
        id: authUser.id,
        nik_sap: u.nik_sap,
        email: authEmail,
        login_identifier: u.login_identifier.toLowerCase(),
        account_type: u.account_type,
        tenant_id: tenantId,
        full_name: u.full_name,
        unit_kerja: u.unit_kerja,
        jabatan: u.jabatan,
        role: u.role,
        is_rkl_reviewer: u.is_rkl_reviewer,
        password_hash: hashPassword(INITIAL_PASSWORD!),
        must_change_password: true,
        is_active: true,
        is_demo: false,
      },
      { onConflict: "login_identifier" }
    );
    if (upsertErr) {
      throw new Error(`Gagal upsert wwtp_users ${u.login_identifier}: ${upsertErr.message}`);
    }
  }

  console.log(`OK: ${createdCount} akun baru dibuat di Supabase Auth, ${updatedCount} sudah ada & disinkronkan.`);

  console.log("=== 3. Verifikasi Login Nyata via Supabase Auth (signInWithPassword) ===");
  const anonClient = createClient(SUPABASE_URL!, ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const testEmail of ["22000016@internal.kinra-wwtp.local", "hse@unilever-smk.example"]) {
    const { data, error } = await anonClient.auth.signInWithPassword({
      email: testEmail,
      password: INITIAL_PASSWORD!,
    });
    if (error || !data.user) {
      throw new Error(`Verifikasi login gagal untuk ${testEmail}: ${error?.message}`);
    }
    console.log(`LOGIN OK: ${testEmail} -> UUID ${data.user.id}`);
  }
}

main().catch((err) => {
  console.error("PROVISIONING FAILED:", err);
  process.exit(1);
});
