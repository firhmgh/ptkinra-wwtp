export type UserRole =
  | "superadmin_it"
  | "bmrti_it"
  | "kasubag_ipal"
  | "reviewer"
  | "ketua_tim"
  | "tenant"
  | "manajemen"
  | "pemasaran"
  | "spi";

export type RklStatus =
  | "baru_diajukan"
  | "menunggu_reviewer"
  | "sedang_diperiksa"
  | "perlu_perbaikan"
  | "revisi_dikirim"
  | "menunggu_ketua_tim"
  | "menunggu_direktur"
  | "disetujui"
  | "ditolak"
  | "selesai";

export type SlaStatus =
  | "aman"
  | "waspada"
  | "terlambat"
  | "sla_terlampaui_10h"
  | "selesai"
  | "batal";

export type ChipTone = "good" | "warn" | "serious" | "crit" | "info" | "brand" | "na";

export type LetterType =
  | "undangan"
  | "permintaan_perbaikan"
  | "pemberitahuan"
  | "berita_acara"
  | "keputusan";

export interface WwtpUser {
  id: string;
  code: string;
  nik_sap: string | null;
  email: string | null;
  login_identifier: string;
  account_type: "internal" | "tenant";
  tenant_id: string | null;
  full_name: string;
  unit_kerja: string;
  jabatan: string;
  role: UserRole;
  is_rkl_reviewer: boolean;
  permission_overrides: Record<string, boolean>;
  password_hash: string;
  must_change_password: boolean;
  token_version: number;
  failed_login_attempts: number;
  locked_until: string | null;
  is_active: boolean;
  last_login_at: string | null;
  is_demo: boolean;
}

export interface SessionUser {
  id: string;
  login_identifier: string;
  nik_sap: string | null;
  email: string | null;
  account_type: "internal" | "tenant";
  tenant_id: string | null;
  full_name: string;
  unit_kerja: string;
  jabatan: string;
  role: UserRole;
  is_rkl_reviewer: boolean;
  permission_overrides: Record<string, boolean>;
  must_change_password: boolean;
  token_version: number;
  is_demo: boolean;
}

export interface WwtpTenant {
  id: string;
  tenant_code: string;
  company_name: string;
  short_name: string;
  operational_status: "pra_operasi" | "konstruksi" | "beroperasi" | "nonaktif";
  marketing_area_ha: number;
  marketing_plot_count: number;
  plot_discrepancy_flag: boolean;
  plot_discrepancy_note: string | null;
  planned_wtp_m3_month: number;
  planned_wwtp_m3_month: number;
  planned_electricity_kwh: number;
  planned_emission_summary: string;
  planned_employees_total: number;
  actual_employees_wni: number;
  actual_employees_wna: number;
  actual_data_period: string;
  pic_name: string;
  pic_email: string;
  is_demo: boolean;
}

export interface RklStepMaster {
  step_number: number;
  phase_code: string;
  phase_label: string;
  step_title: string;
  responsible_role: string;
  sla_days: number;
  sla_day_type: "workday" | "calendar";
  default_status_code: RklStatus;
  description: string;
}

export interface RklStepLog {
  id: string;
  submission_id: string;
  step_number: number;
  cycle_number: number;
  step_status: "belum" | "berjalan" | "selesai" | "dikembalikan" | "dilewati" | "ditolak" | "batal";
  started_at: string | null;
  due_at: string | null;
  completed_at: string | null;
  duration_hours: number | null;
  is_sla_breached: boolean;
  actor_user_id: string | null;
  actor_name_snapshot: string | null;
  notes: string | null;
}

export interface RklReviewNote {
  id: string;
  submission_id: string;
  revision_round: number;
  stage_type: "verifikasi_admin" | "review_ketua" | "sidang_teknis" | "telaah_direktur" | "unlock_darurat";
  decision: string;
  checklist_snapshot: Array<{ item: string; status: "ada" | "tidak_ada" | "perlu_perbaikan"; note?: string }>;
  note_text: string;
  reviewer_user_id: string;
  reviewer_name_snapshot: string;
  reviewer_nik_snapshot: string | null;
  created_at: string;
}

export interface RklSubmission {
  id: string;
  register_number: string;
  tenant_id: string;
  tenant_code?: string;
  tenant_name?: string;
  submission_type: "baru" | "perubahan" | "perpanjangan";
  project_title: string;
  current_step_number: number;
  progress_percent: number;
  status: RklStatus;
  revision_round: number;
  locked_by_user_id: string | null;
  locked_by_name?: string | null;
  locked_by_nik?: string | null;
  locked_at: string | null;
  admin_verified_by_user_id: string | null;
  admin_verified_at: string | null;
  ketua_approved_by_user_id: string | null;
  ketua_approved_at: string | null;
  director_decided_by_user_id: string | null;
  director_decided_at: string | null;
  submitted_at: string;
  current_stage_started_at: string;
  current_stage_due_at: string | null;
  sla_baseline_days: 10 | 30;
  sla_status: SlaStatus;
  sla_label?: string;
  sidang_date: string | null;
  berita_acara_number: string | null;
  director_decision_number: string | null;
  rejection_reason: string | null;
  completed_at: string | null;
  created_by_user_id: string;
  is_demo: boolean;
}

export interface OfficialLetter {
  id: string;
  letter_number: string;
  letter_type: LetterType;
  template_code: string;
  submission_id: string | null;
  register_number?: string | null;
  tenant_id: string;
  tenant_name?: string;
  subject: string;
  letter_date: string;
  meeting_datetime: string | null;
  meeting_location: string | null;
  body_text: string;
  control_stamp: "SALINAN TERKENDALI" | "SALINAN TIDAK TERKENDALI" | "KADALUARSA";
  status: "draft" | "menunggu_ttd" | "terbit" | "batal";
  drafted_by_user_id: string;
  signatory_name_snapshot: string;
  signatory_title_snapshot: string;
  issued_at: string | null;
  is_demo: boolean;
}

export interface LetterTemplate {
  id: string;
  letter_type: LetterType;
  template_code: string;
  template_name: string;
  version_code: string;
  number_pattern: string;
  body_template: string;
  footer_confidentiality_text: string;
  default_signatory_role: string;
  is_active: boolean;
  updated_at: string;
}

export interface UtilityRecord {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  period_year: number;
  period_month: number;
  wtp_clean_water_m3: number;
  wwtp_wastewater_m3: number;
  electricity_kwh: number;
  wwtp_quality_metrics: { ph?: number; cod?: number; bod?: number; tss?: number };
  employees_wni: number;
  employees_wna: number;
  data_source: "rekap_excel_ipal" | "laporan_semester" | "input_manual_ipal" | "input_manual_wtp";
  source_reference: string;
  recorded_by_user_id: string;
  is_demo: boolean;
}

export interface SemesterReport {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  report_year: number;
  semester: 1 | 2;
  template_version: string;
  status: "diajukan" | "dalam_pemeriksaan" | "ditolak_format" | "revisi_diajukan" | "diterima_terbit_bukti";
  receipt_number: string | null;
  receipt_issued_at: string | null;
  summary_payload: {
    wtp_m3?: number;
    wwtp_m3?: number;
    electricity_kwh?: number;
    employees_wni?: number;
    employees_wna?: number;
  };
  rejection_reason: string | null;
  submitted_by_user_id: string;
  submitted_at: string;
  verified_by_user_id: string | null;
  verified_by_name?: string | null;
  verified_at: string | null;
  is_demo: boolean;
}

export interface AuditChecklist {
  id: string;
  checklist_code: string;
  facility_type: "wwtp" | "wtp" | "genset" | "fasilitas_lingkungan";
  frequency: "harian" | "mingguan" | "bulanan" | "insidental";
  inspection_date: string;
  shift_or_slot: string;
  sop_mode: "trial_run_hybrid" | "paperless_resmi";
  items_payload: Array<{
    item_code: string;
    label: string;
    status: "normal" | "perlu_tindakan" | "na";
    note?: string;
  }>;
  overall_status: "normal" | "perlu_tindakan" | "kritis";
  ptp_number: string | null;
  ptp_due_date: string | null;
  ptp_status: "tidak_perlu" | "terbuka" | "menunggu_verifikasi_spi" | "selesai";
  status: "tercatat" | "diverifikasi" | "revisi_catatan";
  printed_count: number;
  recorded_by_user_id: string;
  recorded_by_name?: string;
  verified_by_user_id: string | null;
  spi_closed_by_user_id: string | null;
  is_demo: boolean;
}

export interface IspuStation {
  id: string;
  station_code: string;
  station_name: string;
  location_desc: string;
  latitude: number | null;
  longitude: number | null;
  status: "menunggu_pasang" | "aktif" | "kalibrasi" | "offline";
  last_heartbeat_at: string | null;
  is_demo: boolean;
}

export interface IspuReading {
  id: string;
  station_id: string;
  station_code?: string;
  station_name?: string;
  measured_at: string;
  ispu_score: number;
  ispu_category: "baik" | "sedang" | "tidak_sehat" | "sangat_tidak_sehat" | "berbahaya";
  critical_parameter: string;
  pollutants_payload: Record<string, number>;
  ingest_source: "iot_sensor" | "input_manual_lab";
  is_demo: boolean;
}

export interface WwtpDocument {
  id: string;
  entity_type: "rkl_submission" | "official_letter" | "semester_report" | "audit_checklist" | "template_baku";
  entity_id: string;
  tenant_id: string | null;
  tenant_name?: string | null;
  doc_category: string;
  version_number: number;
  control_stamp: "SALINAN TERKENDALI" | "SALINAN TIDAK TERKENDALI" | "KADALUARSA";
  is_active_final: boolean;
  original_filename: string;
  mime_type: string;
  original_size_bytes: number;
  compressed_size_bytes: number | null;
  sha256_checksum: string;
  storage_status: "active_supabase" | "compressing" | "archived_onedrive" | "dual_stored" | "archive_failed";
  onedrive_web_url: string | null;
  archived_at: string | null;
  uploaded_by_user_id: string;
  is_demo: boolean;
  created_at: string;
}

export interface WwtpNotification {
  id: string;
  recipient_user_id: string;
  category: string;
  severity: "info" | "warn" | "crit" | "good";
  title: string;
  body: string;
  target_href: string;
  is_read: boolean;
  read_at: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface WwtpAuditLog {
  id: number;
  occurred_at: string;
  actor_user_id: string | null;
  actor_identifier: string;
  actor_name: string;
  actor_role: string;
  action_code: string;
  entity_type: string;
  entity_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  ip_address: string | null;
}

export interface StatusConfigItem {
  status_code: RklStatus;
  display_label: string;
  description: string;
  chip_tone: ChipTone;
  sort_order: number;
  is_terminal: boolean;
  is_active: boolean;
}
