/**
 * Pengujian Live RBAC 9 Role, Route Guard, API Manipulation, SoD, & Supabase RLS
 * Menjalankan: npx tsx scripts/test-rbac-e2e.ts
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { canAccessRoute, canApproveKetuaSoD, hasPermission } from "../lib/auth/rbac";
import type { SessionUser, UserRole } from "../lib/types";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const BASE_URL = process.env.TEST_BASE_URL || "https://ptkinra-wwtp.vercel.app";
const INITIAL_PW = (process.env.INITIAL_DEFAULT_PASSWORD || "@Kinra2026").trim();
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

const ROLE_ACCOUNTS: Array<{ role: UserRole; identifier: string; forbiddenRoute: string; allowedRoute: string }> = [
  { role: "superadmin_it", identifier: "99000001", forbiddenRoute: "/rkl-rpl", allowedRoute: "/pengaturan/pengguna" },
  { role: "bmrti_it", identifier: "3023255", forbiddenRoute: "/rkl-rpl", allowedRoute: "/pengaturan/pengguna" },
  { role: "kasubag_ipal", identifier: "22000016", forbiddenRoute: "/pengaturan/pengguna", allowedRoute: "/rkl-rpl" },
  { role: "reviewer", identifier: "22000019", forbiddenRoute: "/tenant", allowedRoute: "/rkl-rpl" },
  { role: "ketua_tim", identifier: "22000015", forbiddenRoute: "/pengaturan/pengguna", allowedRoute: "/rkl-rpl" },
  { role: "tenant", identifier: "hse@unilever-smk.example", forbiddenRoute: "/tenant", allowedRoute: "/rkl-rpl" },
  { role: "manajemen", identifier: "22000005", forbiddenRoute: "/pengaturan/pengguna", allowedRoute: "/rkl-rpl" },
  { role: "pemasaran", identifier: "99000011", forbiddenRoute: "/rkl-rpl", allowedRoute: "/tenant" },
  { role: "spi", identifier: "99000012", forbiddenRoute: "/pengaturan/pengguna", allowedRoute: "/audit-trail" },
];

async function main() {
  console.log(`=== PENGUJIAN LIVE RBAC 9 ROLE TERHADAP ${BASE_URL} ===\n`);
  let passed = 0;
  let failed = 0;

  // 1. Uji Login Live Supabase Auth untuk seluruh 9 Role + Route Guard Matrix
  for (const acc of ROLE_ACCOUNTS) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: acc.identifier, password: INITIAL_PW }),
    });
    const json = await res.json();
    const loginOk = res.ok && json.status === true && json.user?.role === acc.role;
    const allowOk = canAccessRoute(acc.role, acc.allowedRoute) === true;
    const denyOk = canAccessRoute(acc.role, acc.forbiddenRoute) === false;

    if (loginOk && allowOk && denyOk) {
      passed++;
      console.log(
        `[PASS] ${acc.role.padEnd(14)} | Login=${acc.identifier} | Allow(${acc.allowedRoute})=OK | Deny(${acc.forbiddenRoute})=BLOCKED`
      );
    } else {
      failed++;
      console.log(
        `[FAIL] ${acc.role.padEnd(14)} | HTTP=${res.status} loginOk=${loginOk} allowOk=${allowOk} denyOk=${denyOk}`
      );
    }
  }

  // 2. Uji Segregation of Duty (SoD) & Permission Manipulation
  console.log("\n=== PENGUJIAN SEGREGATION OF DUTY (SoD) & PERMISSION ===");
  const kasubagMock: SessionUser = {
    id: "u-05",
    login_identifier: "22000016",
    nik_sap: "22000016",
    email: null,
    account_type: "internal",
    tenant_id: null,
    full_name: "Asrul Hakim Matondang",
    unit_kerja: "BAPRK",
    jabatan: "Kasubag IPAL",
    role: "kasubag_ipal",
    is_rkl_reviewer: true,
    permission_overrides: {},
    must_change_password: false,
    token_version: 1,
    is_demo: false,
  };
  const ketuaMock: SessionUser = { ...kasubagMock, id: "u-09", role: "ketua_tim", is_rkl_reviewer: false };
  const spiMock: SessionUser = { ...kasubagMock, id: "u-12", role: "spi", is_rkl_reviewer: false };

  const sodChecks = [
    { name: "Kasubag IPAL tidak boleh approve Ketua Tim (SoD)", ok: !canApproveKetuaSoD(kasubagMock, "u-05", "u-05") },
    { name: "Ketua Tim tidak boleh approve berkas yang dikuncinya sendiri (SoD)", ok: !canApproveKetuaSoD(ketuaMock, "u-09", "u-09") },
    { name: "Ketua Tim boleh approve berkas yang diperiksa Reviewer lain", ok: canApproveKetuaSoD(ketuaMock, "u-05", "u-05") },
    { name: "SPI tidak boleh claim/approve/submit (Read-Only Audit)", ok: !hasPermission(spiMock, "rkl:claim_lock") && !hasPermission(spiMock, "rkl:approve_ketua") && !hasPermission(spiMock, "rkl:decide_direktur") },
  ];

  for (const c of sodChecks) {
    if (c.ok) {
      passed++;
      console.log(`[PASS] ${c.name}`);
    } else {
      failed++;
      console.log(`[FAIL] ${c.name}`);
    }
  }

  // 3. Uji Supabase RLS Deny-by-Default menggunakan anon key langsung
  console.log("\n=== PENGUJIAN SUPABASE RLS DENY-BY-DEFAULT (ANON KEY) ===");
  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  for (const tbl of ["wwtp_users", "wwtp_tenants", "wwtp_rkl_submissions", "wwtp_audit_logs"]) {
    const { data, error } = await anon.from(tbl).select("*").limit(5);
    const blocked = (!error && Array.isArray(data) && data.length === 0) || Boolean(error);
    if (blocked) {
      passed++;
      console.log(`[PASS] RLS ${tbl}: 0 baris terekspos ke anon key`);
    } else {
      failed++;
      console.log(`[FAIL] RLS ${tbl}: ${data?.length} baris terekspos!`);
    }
  }

  console.log(`\n=== RINGKASAN: ${passed} PASS, ${failed} FAIL ===`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
