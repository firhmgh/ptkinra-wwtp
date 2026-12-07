-- 006_review_notes_decision_check.sql
-- Menyesuaikan CHECK constraint decision pada public.wwtp_rkl_review_notes
-- agar mendukung dua keputusan resmi alur terbaru ('diterima', 'dikembalikan')
-- tanpa menghapus atau merusak nilai historis yang sudah tersimpan.

ALTER TABLE public.wwtp_rkl_review_notes
  DROP CONSTRAINT IF EXISTS wwtp_rkl_review_notes_decision_check;

ALTER TABLE public.wwtp_rkl_review_notes
  ADD CONSTRAINT wwtp_rkl_review_notes_decision_check
  CHECK (
    decision IN (
      'diterima',
      'dikembalikan',
      'lengkap_benar',
      'kembalikan_revisi',
      'setujui_ketua',
      'kembalikan_ke_reviewer',
      'catatan_sidang',
      'disetujui_direktur',
      'ditolak_direktur',
      'unlock_alih_tugas'
    )
  );
