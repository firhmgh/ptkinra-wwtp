/**
 * Uji E2E alur sederhana RKL-RPL terhadap server lokal (next start) + Supabase.
 * Tenant upload → Reviewer periksa → Dikembalikan → Tenant upload ulang → Diterima,
 * plus uji negatif (non-PDF, >50 MB, akses lintas tenant, keputusan tanpa catatan, reviewer lain).
 * Data uji ditandai is_demo=true di akhir agar tidak tampil di aplikasi.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { SignJWT } from "jose";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const BASE = process.env.E2E_BASE || "http://localhost:3100";
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

let pass = 0;
let failCount = 0;
function check(name: string, ok: boolean, extra = "") {
  if (ok) pass++;
  else failCount++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
}

async function cookieFor(identifier: string) {
  const { data: u } = await sb.from("wwtp_users").select("*").eq("login_identifier", identifier).single();
  const user = {
    id: u.id, nik_sap: u.nik_sap, email: u.email, login_identifier: u.login_identifier, account_type: u.account_type,
    tenant_id: u.tenant_id, full_name: u.full_name, unit_kerja: u.unit_kerja, jabatan: u.jabatan, role: u.role,
    is_rkl_reviewer: u.is_rkl_reviewer, permission_overrides: u.permission_overrides || {}, must_change_password: false,
  };
  const token = await new SignJWT({ user }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("1h")
    .sign(new TextEncoder().encode(process.env.AUTH_SESSION_SECRET!));
  return `kinra_wwtp_session=${token}`;
}

async function api(cookie: string, path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: { cookie, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  let json: any = null;
  try { json = await res.json(); } catch { /* redirect */ }
  return { status: res.status, json, location: res.headers.get("location") };
}

function pdfBytes(label: string) {
  return new TextEncoder().encode(`%PDF-1.4\n1 0 obj<<>>endobj\n% ${label}\ntrailer<<>>\n%%EOF\n`);
}

async function uploadAs(cookie: string, name: string, bytes: Uint8Array, mime = "application/pdf") {
  const r = await api(cookie, "/api/rkl-rpl/upload-url", { filename: name, size: bytes.length, mime });
  if (r.status !== 200) return { ok: false, r };
  const { error } = await anon.storage.from("rkl-documents").uploadToSignedUrl(r.json.data.path, r.json.data.token, new Blob([bytes.slice().buffer as ArrayBuffer], { type: mime }), { contentType: mime });
  return { ok: !error, path: r.json.data.path as string, error };
}

async function main() {
  const tenantA = await cookieFor("hse@unilever-smk.example");
  const tenantB = await cookieFor("env@basic-sumatera.example");
  const reviewer1 = await cookieFor("22000037");
  const reviewer2 = await cookieFor("22000019");

  // --- Negatif: validasi upload
  check("Tolak MIME non-PDF", (await api(tenantA, "/api/rkl-rpl/upload-url", { filename: "x.docx", size: 100, mime: "application/msword" })).status === 400);
  check("Tolak ukuran > 50 MB", (await api(tenantA, "/api/rkl-rpl/upload-url", { filename: "x.pdf", size: 50 * 1024 * 1024 + 1, mime: "application/pdf" })).status === 400);
  check("Reviewer tidak bisa minta upload URL", (await api(reviewer1, "/api/rkl-rpl/upload-url", { filename: "x.pdf", size: 100, mime: "application/pdf" })).status === 403);

  const fake = await uploadAs(tenantA, "palsu.pdf", new TextEncoder().encode("bukan pdf sama sekali"));
  const fakeSubmit = await api(tenantA, "/api/rkl-rpl", { project_title: "[UJI E2E] Dokumen Palsu", object_path: fake.path, filename: "palsu.pdf" });
  check("Tolak berkas berekstensi .pdf tetapi bukan PDF (signature)", fakeSubmit.status === 400, fakeSubmit.json?.message);

  // --- 1. Tenant upload
  const up1 = await uploadAs(tenantA, "RKL_RPL_v1.pdf", pdfBytes("v1"));
  check("Upload v1 ke storage privat", up1.ok, String(up1.error ?? ""));
  const created = await api(tenantA, "/api/rkl-rpl", { project_title: "[UJI E2E] Pembangunan Unit Pengolahan", submission_type: "baru", object_path: up1.path, filename: "RKL_RPL_v1.pdf" });
  check("Tenant membuat pengajuan", created.status === 201, created.json?.message);
  const id = created.json?.data?.id as string;
  check("Status awal Menunggu Pemeriksaan", created.json?.data?.status === "menunggu_reviewer");
  check("Path berkas tidak bisa dipakai ulang", (await api(tenantA, "/api/rkl-rpl", { project_title: "[UJI E2E] Duplikat Path", object_path: up1.path, filename: "a.pdf" })).status === 409);

  // --- Akses
  check("Tenant lain tidak bisa melihat detail", (await api(tenantB, `/api/rkl-rpl/${id}/action`, { action: "reupload" })).status === 403);
  const listB = await api(tenantB, "/api/rkl-rpl");
  check("Tenant lain tidak melihat pengajuan di daftar", !listB.json?.data?.some((r: any) => r.id === id));
  check("Tenant tidak bisa memberi keputusan", (await api(tenantA, `/api/rkl-rpl/${id}/action`, { action: "accept" })).status === 403);
  const { data: bucketObj } = await anon.storage.from("rkl-documents").download(up1.path!);
  check("Berkas tidak bisa diunduh publik tanpa signed URL", !bucketObj);

  // --- 2. Reviewer periksa (klaim atomik)
  const claim1 = await api(reviewer1, `/api/rkl-rpl/${id}/action`, { action: "claim" });
  check("Reviewer 1 mengambil berkas", claim1.status === 200 && claim1.json?.data?.status === "sedang_diperiksa", claim1.json?.message);
  check("Reviewer 2 tidak bisa mengambil berkas yang sama", (await api(reviewer2, `/api/rkl-rpl/${id}/action`, { action: "claim" })).status >= 403);
  check("Reviewer 2 tidak bisa memberi keputusan", (await api(reviewer2, `/api/rkl-rpl/${id}/action`, { action: "accept" })).status === 403);

  // --- 3. Dikembalikan (wajib catatan)
  check("Dikembalikan tanpa catatan ditolak", (await api(reviewer1, `/api/rkl-rpl/${id}/action`, { action: "return", note: "kurang" })).status === 400);
  const ret = await api(reviewer1, `/api/rkl-rpl/${id}/action`, { action: "return", note: "Lampiran B neraca air belum dilengkapi dan peta lokasi belum berskala." });
  check("Reviewer mengembalikan dengan catatan", ret.status === 200 && ret.json?.data?.status === "perlu_perbaikan", ret.json?.message);

  // --- 4. Tenant upload ulang → kembali ke reviewer yang sama
  const up2 = await uploadAs(tenantA, "RKL_RPL_v2.pdf", pdfBytes("v2"));
  const re = await api(tenantA, `/api/rkl-rpl/${id}/action`, { action: "reupload", object_path: up2.path, filename: "RKL_RPL_v2.pdf" });
  check("Tenant mengunggah ulang", re.status === 200 && re.json?.data?.status === "revisi_dikirim", re.json?.message);
  check("Berkas tetap terkunci ke reviewer yang sama", re.json?.data?.locked_by_name === "Arie Satrya Yus");

  // --- 5. Diterima
  const acc = await api(reviewer1, `/api/rkl-rpl/${id}/action`, { action: "accept", note: "Dokumen sudah sesuai." });
  check("Reviewer menerima dokumen", acc.status === 200 && acc.json?.data?.status === "disetujui", acc.json?.message);
  check("Keputusan tidak bisa diulang setelah diterima", (await api(reviewer1, `/api/rkl-rpl/${id}/action`, { action: "return", note: "Coba ubah keputusan setelah diterima." })).status >= 400);

  // --- Kronologi & dokumen
  const { data: logs } = await sb.from("wwtp_audit_logs").select("action_code, actor_name, occurred_at").eq("entity_id", id).like("action_code", "RKL_%").order("occurred_at");
  const seq = (logs || []).map((l) => l.action_code).join(">");
  check("Kronologi lengkap & berurutan", seq === "RKL_UPLOAD>RKL_CLAIM>RKL_RETURN>RKL_REUPLOAD>RKL_ACCEPT", seq);
  const { data: docs } = await sb.from("wwtp_documents").select("id, version_number").eq("entity_id", id).order("version_number");
  check("Dua versi dokumen tersimpan", docs?.length === 2 && docs[1].version_number === 2);

  const { data: notes } = await sb
    .from("wwtp_rkl_review_notes")
    .select("decision, note_text, reviewer_name_snapshot, created_at, checklist_snapshot")
    .eq("submission_id", id)
    .order("created_at");
  const decisions = (notes || []).map((n) => n.decision).join(">");
  check("Catatan keputusan tersimpan (dikembalikan → diterima)", decisions === "dikembalikan>diterima", decisions);
  const refOk = (notes || []).every(
    (n, i) => n.reviewer_name_snapshot === "Arie Satrya Yus" && Boolean(n.created_at) &&
      (n.checklist_snapshot as Array<{ version?: number; document_id?: string }>)?.[0]?.version === i + 1 &&
      Boolean((n.checklist_snapshot as Array<{ document_id?: string }>)?.[0]?.document_id)
  );
  check("Catatan memuat identitas reviewer, waktu, & referensi dokumen", refOk);
  check("Isi catatan pengembalian tersimpan utuh", notes?.[0]?.note_text?.startsWith("Lampiran B neraca air") === true);

  const dl = await api(tenantA, `/api/rkl-rpl/${id}/documents/${docs?.[0]?.id}`);
  check("Tenant pemilik bisa mengunduh dokumen lama (signed URL)", dl.status === 307 && Boolean(dl.location?.includes("token=")));
  check("Tenant lain tidak bisa mengunduh dokumen", (await api(tenantB, `/api/rkl-rpl/${id}/documents/${docs?.[0]?.id}`)).status === 403);

  const page = await fetch(`${BASE}/rkl-rpl/${id}`, { headers: { cookie: tenantA } });
  const html = await page.text();
  check("Halaman detail menampilkan kronologi", page.status === 200 && html.includes("Kronologi Proses") && html.includes("Keputusan: Dikembalikan"));
  for (const p of ["/surat-resmi", "/laporan-semester"]) {
    const r = await fetch(BASE + p, { headers: { cookie: tenantA }, redirect: "manual" });
    check(`Rute ${p} tidak tersedia`, r.status === 404 || r.status === 307, String(r.status));
  }

  // Immutability kronologi
  const { error: updErr } = await sb.from("wwtp_audit_logs").update({ actor_name: "X" }).eq("entity_id", id);
  check("Kronologi tidak dapat diubah (trigger append-only)", Boolean(updErr), updErr?.message);
  const { error: delErr } = await sb.from("wwtp_audit_logs").delete().eq("entity_id", id);
  check("Kronologi tidak dapat dihapus", Boolean(delErr));

  // Bersihkan dari tampilan
  await sb.from("wwtp_rkl_submissions").update({ is_demo: true }).ilike("project_title", "[UJI E2E]%");
  console.log(`\nHasil: ${pass} lulus, ${failCount} gagal`);
  process.exit(failCount ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
