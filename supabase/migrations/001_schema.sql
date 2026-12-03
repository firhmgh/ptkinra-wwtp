-- ==============================================================================
-- 001_schema.sql — Dashboard WWTP / IPAL PT KINRA (20 Tabel wwtp_*)
-- Target Supabase Project: cswwjdnrubytizjqcqyh
-- Selaras PRD v2.0 & SOP-BMRTI-01 s.d. SOP-BMRTI-09
-- Idempoten: menggunakan CREATE TABLE IF NOT EXISTS & CREATE INDEX IF NOT EXISTS
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. wwtp_tenants — Master Profil Tenant Kawasan (Rencana vs Aktual)
CREATE TABLE IF NOT EXISTS public.wwtp_tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_code TEXT UNIQUE NOT NULL,
  company_name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  operational_status TEXT NOT NULL DEFAULT 'beroperasi'
    CHECK (operational_status IN ('pra_operasi', 'konstruksi', 'beroperasi', 'nonaktif')),
  marketing_area_ha NUMERIC(10,2) DEFAULT 0 CHECK (marketing_area_ha >= 0),
  marketing_plot_count INTEGER DEFAULT 0 CHECK (marketing_plot_count >= 0),
  marketing_synced_at TIMESTAMPTZ,
  plot_discrepancy_flag BOOLEAN NOT NULL DEFAULT false,
  plot_discrepancy_note TEXT,
  planned_wtp_m3_month NUMERIC(14,2) DEFAULT 0 CHECK (planned_wtp_m3_month >= 0),
  planned_wwtp_m3_month NUMERIC(14,2) DEFAULT 0 CHECK (planned_wwtp_m3_month >= 0),
  planned_electricity_kwh NUMERIC(14,2) DEFAULT 0 CHECK (planned_electricity_kwh >= 0),
  planned_emission_summary TEXT,
  planned_employees_total INTEGER DEFAULT 0 CHECK (planned_employees_total >= 0),
  actual_employees_wni INTEGER DEFAULT 0 CHECK (actual_employees_wni >= 0),
  actual_employees_wna INTEGER DEFAULT 0 CHECK (actual_employees_wna >= 0),
  actual_data_period TEXT,
  pic_name TEXT,
  pic_email TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wwtp_tenants_code ON public.wwtp_tenants (tenant_code);
CREATE INDEX IF NOT EXISTS idx_wwtp_tenants_status ON public.wwtp_tenants (operational_status);

-- 3. wwtp_users — Akun Pengguna Mandiri (9 Role, Tanpa SSO, Hash scrypt)
CREATE TABLE IF NOT EXISTS public.wwtp_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nik_sap TEXT UNIQUE,
  email TEXT UNIQUE,
  login_identifier TEXT UNIQUE NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('internal', 'tenant')),
  tenant_id UUID REFERENCES public.wwtp_tenants(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  unit_kerja TEXT NOT NULL DEFAULT '',
  jabatan TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (
    role IN (
      'superadmin_it', 'bmrti_it', 'kasubag_ipal', 'reviewer',
      'ketua_tim', 'tenant', 'manajemen', 'pemasaran', 'spi'
    )
  ),
  is_rkl_reviewer BOOLEAN NOT NULL DEFAULT false,
  permission_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  password_hash TEXT NOT NULL,
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  password_changed_at TIMESTAMPTZ,
  token_version INTEGER NOT NULL DEFAULT 1,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_internal_nik CHECK (account_type = 'tenant' OR nik_sap IS NOT NULL),
  CONSTRAINT chk_user_tenant_ref CHECK (account_type = 'internal' OR tenant_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_wwtp_users_identifier ON public.wwtp_users (login_identifier);
CREATE INDEX IF NOT EXISTS idx_wwtp_users_nik ON public.wwtp_users (nik_sap);
CREATE INDEX IF NOT EXISTS idx_wwtp_users_role ON public.wwtp_users (role);
CREATE INDEX IF NOT EXISTS idx_wwtp_users_tenant ON public.wwtp_users (tenant_id);

-- 2. wwtp_tenant_plots_ref — Referensi Pemetaan Kavling & Perjanjian (Otoritas Pemasaran)
CREATE TABLE IF NOT EXISTS public.wwtp_tenant_plots_ref (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.wwtp_tenants(id) ON DELETE CASCADE,
  block_code TEXT NOT NULL,
  plot_number TEXT NOT NULL,
  agreement_number TEXT,
  allocated_area_ha NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (allocated_area_ha >= 0),
  is_shared_plot BOOLEAN NOT NULL DEFAULT false,
  validated_by_user_id UUID REFERENCES public.wwtp_users(id),
  validated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wwtp_plots_tenant ON public.wwtp_tenant_plots_ref (tenant_id);
CREATE INDEX IF NOT EXISTS idx_wwtp_plots_number ON public.wwtp_tenant_plots_ref (block_code, plot_number);

-- 4. wwtp_status_configs — Konfigurasi 10 Status RKL-RPL & Modul Lain
CREATE TABLE IF NOT EXISTS public.wwtp_status_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_code TEXT NOT NULL CHECK (module_code IN ('rkl_rpl', 'surat', 'semester', 'checklist')),
  status_code TEXT NOT NULL,
  display_label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  chip_tone TEXT NOT NULL DEFAULT 'info'
    CHECK (chip_tone IN ('good', 'warn', 'serious', 'crit', 'info', 'brand', 'na')),
  sort_order SMALLINT NOT NULL DEFAULT 1,
  allowed_next_codes TEXT[] NOT NULL DEFAULT '{}',
  is_terminal BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_by_user_id UUID REFERENCES public.wwtp_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (module_code, status_code)
);

-- 5. wwtp_rkl_step_master — Master Konfigurasi Matriks 34 Langkah RKL-RPL Rinci
CREATE TABLE IF NOT EXISTS public.wwtp_rkl_step_master (
  step_number SMALLINT PRIMARY KEY CHECK (step_number BETWEEN 1 AND 34),
  phase_code TEXT NOT NULL CHECK (
    phase_code IN (
      'registrasi', 'keranjang', 'verifikasi_admin', 'perbaikan_admin',
      'persetujuan_ketua', 'sidang_kelayakan', 'revisi_sidang', 'penerbitan'
    )
  ),
  phase_label TEXT NOT NULL,
  step_title TEXT NOT NULL,
  responsible_role TEXT NOT NULL,
  sla_days INTEGER CHECK (sla_days IS NULL OR sla_days >= 0),
  sla_day_type TEXT NOT NULL DEFAULT 'workday' CHECK (sla_day_type IN ('workday', 'calendar')),
  default_status_code TEXT NOT NULL DEFAULT 'sedang_diperiksa',
  is_mandatory BOOLEAN NOT NULL DEFAULT true,
  is_confirmed_sop BOOLEAN NOT NULL DEFAULT false,
  required_doc_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL DEFAULT ''
);

-- 6. wwtp_rkl_submissions — Transaksi Pengajuan RKL-RPL Rinci (10 Status + SoD)
CREATE TABLE IF NOT EXISTS public.wwtp_rkl_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  register_number TEXT UNIQUE NOT NULL,
  tenant_id UUID NOT NULL REFERENCES public.wwtp_tenants(id) ON DELETE RESTRICT,
  submission_type TEXT NOT NULL DEFAULT 'baru'
    CHECK (submission_type IN ('baru', 'perubahan', 'perpanjangan')),
  project_title TEXT NOT NULL,
  current_step_number SMALLINT NOT NULL DEFAULT 1 REFERENCES public.wwtp_rkl_step_master(step_number),
  progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'baru_diajukan' CHECK (
    status IN (
      'baru_diajukan', 'menunggu_reviewer', 'sedang_diperiksa', 'perlu_perbaikan',
      'revisi_dikirim', 'menunggu_ketua_tim', 'menunggu_direktur',
      'disetujui', 'ditolak', 'selesai'
    )
  ),
  revision_round INTEGER NOT NULL DEFAULT 0,
  locked_by_user_id UUID REFERENCES public.wwtp_users(id),
  locked_at TIMESTAMPTZ,
  admin_verified_by_user_id UUID REFERENCES public.wwtp_users(id),
  admin_verified_at TIMESTAMPTZ,
  ketua_approved_by_user_id UUID REFERENCES public.wwtp_users(id),
  ketua_approved_at TIMESTAMPTZ,
  director_decided_by_user_id UUID REFERENCES public.wwtp_users(id),
  director_decided_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_stage_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_stage_due_at TIMESTAMPTZ,
  sla_baseline_days INTEGER NOT NULL DEFAULT 10 CHECK (sla_baseline_days IN (10, 30)),
  sla_status TEXT NOT NULL DEFAULT 'aman'
    CHECK (sla_status IN ('aman', 'waspada', 'terlambat', 'sla_terlampaui_10h', 'selesai', 'batal')),
  sidang_date DATE,
  berita_acara_number TEXT,
  director_decision_number TEXT,
  rejection_reason TEXT,
  completed_at TIMESTAMPTZ,
  created_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_rkl_sod CHECK (
    ketua_approved_by_user_id IS NULL OR (
      ketua_approved_by_user_id IS DISTINCT FROM locked_by_user_id
      AND ketua_approved_by_user_id IS DISTINCT FROM admin_verified_by_user_id
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_rkl_sub_tenant ON public.wwtp_rkl_submissions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rkl_sub_status ON public.wwtp_rkl_submissions (status);
CREATE INDEX IF NOT EXISTS idx_rkl_sub_locked ON public.wwtp_rkl_submissions (locked_by_user_id);
CREATE INDEX IF NOT EXISTS idx_rkl_sub_sla ON public.wwtp_rkl_submissions (sla_status, current_stage_due_at);

-- 7. wwtp_rkl_step_logs — Log Progres Aktual per Langkah (Matriks 1-34)
CREATE TABLE IF NOT EXISTS public.wwtp_rkl_step_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.wwtp_rkl_submissions(id) ON DELETE CASCADE,
  step_number SMALLINT NOT NULL REFERENCES public.wwtp_rkl_step_master(step_number),
  cycle_number INTEGER NOT NULL DEFAULT 1,
  step_status TEXT NOT NULL DEFAULT 'belum'
    CHECK (step_status IN ('belum', 'berjalan', 'selesai', 'dikembalikan', 'dilewati', 'ditolak', 'batal')),
  started_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_hours NUMERIC(10,2),
  is_sla_breached BOOLEAN NOT NULL DEFAULT false,
  actor_user_id UUID REFERENCES public.wwtp_users(id),
  actor_name_snapshot TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rkl_steplog_sub_step ON public.wwtp_rkl_step_logs (submission_id, step_number, cycle_number);

-- 8. wwtp_rkl_review_notes — Catatan Verifikasi & Penolakan Beridentitas (Immutable)
CREATE TABLE IF NOT EXISTS public.wwtp_rkl_review_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.wwtp_rkl_submissions(id) ON DELETE RESTRICT,
  revision_round INTEGER NOT NULL DEFAULT 0,
  stage_type TEXT NOT NULL
    CHECK (stage_type IN ('verifikasi_admin', 'review_ketua', 'sidang_teknis', 'telaah_direktur', 'unlock_darurat')),
  decision TEXT NOT NULL
    CHECK (decision IN ('lengkap_benar', 'kembalikan_revisi', 'setujui_ketua', 'kembalikan_ke_reviewer', 'catatan_sidang', 'disetujui_direktur', 'ditolak_direktur', 'unlock_alih_tugas')),
  checklist_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  note_text TEXT NOT NULL CHECK (length(trim(note_text)) >= 10),
  reviewer_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  reviewer_name_snapshot TEXT NOT NULL,
  reviewer_nik_snapshot TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rkl_notes_sub ON public.wwtp_rkl_review_notes (submission_id, created_at DESC);

-- 9. wwtp_letter_templates — Master Template 5 Jenis Surat Resmi & Kop PT KINRA
CREATE TABLE IF NOT EXISTS public.wwtp_letter_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_type TEXT NOT NULL
    CHECK (letter_type IN ('undangan', 'permintaan_perbaikan', 'pemberitahuan', 'berita_acara', 'keputusan')),
  template_code TEXT UNIQUE NOT NULL,
  template_name TEXT NOT NULL,
  version_code TEXT NOT NULL DEFAULT '00',
  number_pattern TEXT NOT NULL,
  header_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  body_template TEXT NOT NULL,
  footer_confidentiality_text TEXT NOT NULL DEFAULT 'Dilarang Memperbanyak, Atau Menyadur Isi Dari Dokumen Sistem Manajemen Ini Tanpa Seizin Dari Top Manajemen PT Kawasan Industri Nusantara.',
  default_signatory_role TEXT NOT NULL DEFAULT 'ketua_tim',
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_by_user_id UUID REFERENCES public.wwtp_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. wwtp_documents — Manajemen Dokumen, Versi, Cap SOP-BMRTI-08, & OneDrive (Zero-Deletion)
CREATE TABLE IF NOT EXISTS public.wwtp_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('rkl_submission', 'official_letter', 'semester_report', 'audit_checklist', 'template_baku')),
  entity_id UUID NOT NULL,
  tenant_id UUID REFERENCES public.wwtp_tenants(id),
  doc_category TEXT NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  control_stamp TEXT NOT NULL DEFAULT 'SALINAN TERKENDALI'
    CHECK (control_stamp IN ('SALINAN TERKENDALI', 'SALINAN TIDAK TERKENDALI', 'KADALUARSA')),
  is_active_final BOOLEAN NOT NULL DEFAULT false,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  original_size_bytes BIGINT NOT NULL CHECK (original_size_bytes > 0),
  compressed_size_bytes BIGINT,
  sha256_checksum TEXT,
  storage_status TEXT NOT NULL DEFAULT 'active_supabase'
    CHECK (storage_status IN ('active_supabase', 'compressing', 'archived_onedrive', 'dual_stored', 'archive_failed')),
  supabase_bucket TEXT,
  supabase_object_path TEXT,
  onedrive_item_id TEXT,
  onedrive_web_url TEXT,
  archived_at TIMESTAMPTZ,
  uploaded_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wwtp_docs_entity ON public.wwtp_documents (entity_type, entity_id, version_number);
CREATE INDEX IF NOT EXISTS idx_wwtp_docs_tenant ON public.wwtp_documents (tenant_id);
CREATE INDEX IF NOT EXISTS idx_wwtp_docs_archive ON public.wwtp_documents (storage_status);

-- 10. wwtp_official_letters — Record 5 Jenis Surat Resmi (Immutable setelah terbit)
CREATE TABLE IF NOT EXISTS public.wwtp_official_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_number TEXT UNIQUE NOT NULL,
  letter_type TEXT NOT NULL
    CHECK (letter_type IN ('undangan', 'permintaan_perbaikan', 'pemberitahuan', 'berita_acara', 'keputusan')),
  template_id UUID REFERENCES public.wwtp_letter_templates(id),
  submission_id UUID REFERENCES public.wwtp_rkl_submissions(id),
  tenant_id UUID NOT NULL REFERENCES public.wwtp_tenants(id),
  subject TEXT NOT NULL,
  letter_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meeting_datetime TIMESTAMPTZ,
  meeting_location TEXT,
  rendered_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  rendered_html_snapshot TEXT NOT NULL DEFAULT '',
  control_stamp TEXT NOT NULL DEFAULT 'SALINAN TERKENDALI'
    CHECK (control_stamp IN ('SALINAN TERKENDALI', 'SALINAN TIDAK TERKENDALI', 'KADALUARSA')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'menunggu_ttd', 'terbit', 'batal')),
  drafted_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  reviewed_by_user_id UUID REFERENCES public.wwtp_users(id),
  signed_by_user_id UUID REFERENCES public.wwtp_users(id),
  signatory_name_snapshot TEXT,
  signatory_title_snapshot TEXT,
  issued_at TIMESTAMPTZ,
  pdf_document_id UUID REFERENCES public.wwtp_documents(id),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wwtp_letters_tenant ON public.wwtp_official_letters (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_wwtp_letters_sub ON public.wwtp_official_letters (submission_id, letter_type);

-- 12. wwtp_utility_records — Data Operasional Aktual WTP, WWTP, Listrik, & Karyawan
CREATE TABLE IF NOT EXISTS public.wwtp_utility_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.wwtp_tenants(id) ON DELETE RESTRICT,
  period_year SMALLINT NOT NULL CHECK (period_year BETWEEN 2020 AND 2100),
  period_month SMALLINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  wtp_clean_water_m3 NUMERIC(14,2) CHECK (wtp_clean_water_m3 IS NULL OR wtp_clean_water_m3 >= 0),
  wwtp_wastewater_m3 NUMERIC(14,2) CHECK (wwtp_wastewater_m3 IS NULL OR wwtp_wastewater_m3 >= 0),
  electricity_kwh NUMERIC(14,2) CHECK (electricity_kwh IS NULL OR electricity_kwh >= 0),
  wwtp_quality_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  employees_wni INTEGER CHECK (employees_wni IS NULL OR employees_wni >= 0),
  employees_wna INTEGER CHECK (employees_wna IS NULL OR employees_wna >= 0),
  data_source TEXT NOT NULL DEFAULT 'input_manual_ipal'
    CHECK (data_source IN ('rekap_excel_ipal', 'laporan_semester', 'input_manual_ipal', 'input_manual_wtp')),
  source_reference TEXT,
  recorded_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, period_year, period_month)
);

-- 13. wwtp_semester_reports — Laporan Lingkungan Semesteran (S2 2026) & Bukti Lapor Digital
CREATE TABLE IF NOT EXISTS public.wwtp_semester_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.wwtp_tenants(id) ON DELETE RESTRICT,
  report_year SMALLINT NOT NULL CHECK (report_year BETWEEN 2024 AND 2100),
  semester SMALLINT NOT NULL CHECK (semester IN (1, 2)),
  template_version TEXT NOT NULL DEFAULT 'V2026-S2',
  status TEXT NOT NULL DEFAULT 'diajukan'
    CHECK (status IN ('diajukan', 'dalam_pemeriksaan', 'ditolak_format', 'revisi_diajukan', 'diterima_terbit_bukti')),
  receipt_number TEXT UNIQUE,
  receipt_issued_at TIMESTAMPTZ,
  summary_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  rejection_reason TEXT,
  submitted_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_by_user_id UUID REFERENCES public.wwtp_users(id),
  verified_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, report_year, semester)
);

-- 14. wwtp_audit_checklists — Ceklis Operasional Digital (WWTP, WTP, Genset) & PTP (SOP-BMRTI-09)
CREATE TABLE IF NOT EXISTS public.wwtp_audit_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_code TEXT UNIQUE NOT NULL,
  facility_type TEXT NOT NULL CHECK (facility_type IN ('wwtp', 'wtp', 'genset', 'fasilitas_lingkungan')),
  frequency TEXT NOT NULL CHECK (frequency IN ('harian', 'mingguan', 'bulanan', 'insidental')),
  inspection_date DATE NOT NULL DEFAULT CURRENT_DATE,
  shift_or_slot TEXT NOT NULL DEFAULT 'Pagi',
  sop_mode TEXT NOT NULL DEFAULT 'trial_run_hybrid'
    CHECK (sop_mode IN ('trial_run_hybrid', 'paperless_resmi')),
  items_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
  overall_status TEXT NOT NULL DEFAULT 'normal'
    CHECK (overall_status IN ('normal', 'perlu_tindakan', 'kritis')),
  ptp_number TEXT,
  ptp_due_date DATE,
  ptp_status TEXT NOT NULL DEFAULT 'tidak_perlu'
    CHECK (ptp_status IN ('tidak_perlu', 'terbuka', 'menunggu_verifikasi_spi', 'selesai')),
  status TEXT NOT NULL DEFAULT 'tercatat'
    CHECK (status IN ('tercatat', 'diverifikasi', 'revisi_catatan')),
  printed_count INTEGER NOT NULL DEFAULT 0,
  recorded_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  verified_by_user_id UUID REFERENCES public.wwtp_users(id),
  verified_at TIMESTAMPTZ,
  spi_closed_by_user_id UUID REFERENCES public.wwtp_users(id),
  spi_closed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. wwtp_ispu_stations — Master Stasiun Sensor Kualitas Udara ISPU
CREATE TABLE IF NOT EXISTS public.wwtp_ispu_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_code TEXT UNIQUE NOT NULL,
  station_name TEXT NOT NULL,
  location_desc TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  api_key_hash TEXT,
  status TEXT NOT NULL DEFAULT 'menunggu_pasang'
    CHECK (status IN ('menunggu_pasang', 'aktif', 'kalibrasi', 'offline')),
  last_heartbeat_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. wwtp_ispu_readings — Telemetri & Uji Manual Kualitas Udara ISPU
CREATE TABLE IF NOT EXISTS public.wwtp_ispu_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.wwtp_ispu_stations(id) ON DELETE CASCADE,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ispu_score NUMERIC(6,2) NOT NULL CHECK (ispu_score >= 0),
  ispu_category TEXT NOT NULL
    CHECK (ispu_category IN ('baik', 'sedang', 'tidak_sehat', 'sangat_tidak_sehat', 'berbahaya')),
  critical_parameter TEXT NOT NULL DEFAULT 'PM2.5',
  pollutants_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ingest_source TEXT NOT NULL DEFAULT 'input_manual_lab'
    CHECK (ingest_source IN ('iot_sensor', 'input_manual_lab')),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ispu_readings_station_time ON public.wwtp_ispu_readings (station_id, measured_at DESC);

-- 17. wwtp_notifications — Notifikasi In-App per Pengguna
CREATE TABLE IF NOT EXISTS public.wwtp_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES public.wwtp_users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'sistem',
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warn', 'crit', 'good')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_href TEXT NOT NULL DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wwtp_notif_user ON public.wwtp_notifications (recipient_user_id, is_read, created_at DESC);

-- 18. wwtp_audit_logs — Audit Trail Permanen (Append-Only Immutable)
CREATE TABLE IF NOT EXISTS public.wwtp_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_user_id UUID REFERENCES public.wwtp_users(id),
  actor_identifier TEXT NOT NULL DEFAULT 'SYSTEM',
  actor_name TEXT NOT NULL DEFAULT 'Sistem',
  actor_role TEXT NOT NULL DEFAULT 'system',
  action_code TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_data JSONB,
  after_data JSONB,
  ip_address TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_wwtp_audit_occurred ON public.wwtp_audit_logs (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_wwtp_audit_entity ON public.wwtp_audit_logs (entity_type, entity_id);

-- 19. wwtp_access_review_logs — Review Berkala & Penghapusan Hak Akses (SOP-BMRTI-04)
CREATE TABLE IF NOT EXISTS public.wwtp_access_review_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_period TEXT NOT NULL,
  unit_kerja TEXT NOT NULL,
  reviewed_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  validity_status TEXT NOT NULL
    CHECK (validity_status IN ('valid', 'tidak_valid_dinonaktifkan', 'perlu_ubah_role')),
  memo_reference TEXT,
  confirmed_by_unit_head TEXT,
  executed_by_user_id UUID NOT NULL REFERENCES public.wwtp_users(id),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 20. wwtp_backup_restore_logs — Pencatatan Backup & Restore (SOP-BMRTI-05)
CREATE TABLE IF NOT EXISTS public.wwtp_backup_restore_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_type TEXT NOT NULL
    CHECK (activity_type IN ('full_backup', 'incremental_backup', 'restore_request', 'restore_executed')),
  storage_media TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'berhasil'
    CHECK (status IN ('berhasil', 'gagal', 'menunggu_persetujuan', 'ditolak')),
  requested_by_user_id UUID REFERENCES public.wwtp_users(id),
  approved_by_user_id UUID REFERENCES public.wwtp_users(id),
  executed_by_user_id UUID REFERENCES public.wwtp_users(id),
  checksum_or_ref TEXT,
  notes TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
