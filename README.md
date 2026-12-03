# Dashboard WWTP / IPAL PT KINRA (KEK Sei Mangkei)

Sistem Informasi Lingkungan Hidup, Matriks 34 Langkah RKL-RPL Rinci, Administrasi 5 Jenis Surat Resmi berbasis SOP BMRTI, Utilitas WTP/WWTP/Listrik, Laporan Semesteran S2 2026, Checklist Audit Digital & PTP (`SOP-BMRTI-09`), Monitoring Udara ISPU, Arsip OneDrive, dan 10 Modul Laporan Terperinci PT Kawasan Industri Nusantara (KINRA).

## 1. Stack Teknologi
- **Framework:** Next.js 14 (App Router), React 18, TypeScript (`strict: true`)
- **UI & Design System:** Tailwind CSS 3.4 + KINRA Design Tokens (`app/kinra-tokens.css` — Dark Mode default `#041214`/`#0b1d20`/`#3cc2c6`/`#008187` + Light Mode setara), Tipografi `Nunito Sans` & `IBM Plex Mono`, Ikon `lucide-react`
- **Database Target:** Supabase Project `cswwjdnrubytizjqcqyh` (20 tabel `wwtp_*`, RLS *deny-by-default*, trigger *immutable*, RPC atomik `wwtp_claim_rkl_submission`)
- **Autentikasi Mandiri (Tanpa SSO):** NIK SAP (Internal) & Email Resmi (Tenant), hash `scrypt` per-pengguna, JWT HS256 (`jose`) dalam cookie `HttpOnly` (`kinra_wwtp_session`), wajib ganti kata sandi awal `@Kinra2026`, *idle timeout* 10 menit, dan *lockout* 5× gagal.
- **Ekspor:** PDF (`jspdf` + `jspdf-autotable`), Excel (`.xlsx` via `exceljs` dengan sanitasi `excelSafe()`), dan CSV (UTF-8 BOM).

## 2. Setup Lokal
```bash
# 1. Instal dependensi
npm install

# 2. Salin konfigurasi environment (JANGAN commit .env.local)
cp .env.example .env.local

# 3. Jalankan server pengembangan
npm run dev
```
Aplikasi akan berjalan di `http://localhost:3000`. Jika kredensial Supabase belum diisi di `.env.local`, aplikasi berjalan pada **Mode DEMO** yang konsisten penuh dengan BAB 9 PRD v2.0.

## 3. Migrasi Database Supabase (`cswwjdnrubytizjqcqyh`)
Jalankan file migrasi secara berurutan pada SQL Editor Supabase setelah memeriksa tabel eksisting:
1. `supabase/migrations/001_schema.sql` — 20 tabel `wwtp_*`, relasi, constraint SoD, dan index
2. `supabase/migrations/002_rls_and_triggers.sql` — RLS *deny-by-default* & trigger *immutable*
3. `supabase/migrations/003_functions.sql` — RPC atomik `wwtp_claim_rkl_submission`
4. `supabase/migrations/004_seed_master.sql` — Master 10 status, 34 langkah RKL-RPL, & 5 template surat

## 4. Akun Uji `DEMO` (9 Role, Password Awal: `@Kinra2026`)
Seluruh akun wajib mengganti kata sandi pada login pertama melalui `/ubah-sandi`:

| Role | Login Identifier | Nama |
| :--- | :--- | :--- |
| `superadmin_it` | `99000001` | Superadmin TI KINRA `[DEMO]` |
| `bmrti_it` | `3023255` | M Indra Utama |
| `kasubag_ipal` | `22000016` | Asrul Hakim Matondang (Reviewer #1) |
| `reviewer` | `22000019` | Ananda S. Lubis (Reviewer #2) |
| `reviewer` | `22000037` | Arie Satrya Yus (Reviewer #3) |
| `reviewer` | `99000008` | Tata Pratama `[DEMO TBD-03]` (Reviewer #4) |
| `ketua_tim` | `22000015` | Tahan Franciskus Sianturi |
| `manajemen` | `22000005` | Alwin Abdi (Direktur) |
| `pemasaran` | `99000011` | PIC Validasi Pemasaran `[DEMO]` |
| `spi` | `99000012` | Auditor Internal SPI `[DEMO]` |
| `tenant` | `hse.demo@unilever-smk.example` | Budi Santoso (PT Unilever Oleochemical) |
| `tenant` | `env.demo@basic-sumatera.example` | Hendra Wijaya (PT Basic International) |
| `tenant` | `she.demo@inl-seimangkei.example` | Siti Rahmawati (PT Industri Nabati Lestari) |
| `tenant` | `project.demo@excellifecare.example` | Daniel Halim (PT Excel Lifecare) |

## 5. Pengujian & Build
```bash
npm run typecheck
npm run lint
npm run build
```

## 6. Status Integrasi & Item `TBD`
- **OneDrive (`TBD-20`):** Struktur metadata, checksum SHA-256, cap `KADALUARSA`, dan env vars siap; koneksi aktif menunggu kredensial Azure AD / Microsoft Graph API resmi.
- **Sensor IoT ISPU (`TBD-19`):** Endpoint `POST /api/iot/ispu/ingest` (ber-header `X-Device-Key`) dan *graceful fallback* siap; koneksi perangkat lapangan menunggu finalisasi vendor.
- **Penomoran Surat Dinas (`TBD-13`):** Menggunakan pola konfigurabel prefiks `DEMO/...` hingga format resmi `SOP-BAGCS-01` dikonfirmasi.
