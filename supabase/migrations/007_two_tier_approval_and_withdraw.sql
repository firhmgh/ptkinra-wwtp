-- 007_two_tier_approval_and_withdraw.sql
-- Mendukung status 'ditarik' untuk penarikan pengajuan oleh Tenant sebelum diklaim Reviewer
-- serta keputusan Ketua Tim pada wwtp_rkl_review_notes tanpa merusak data historis.

ALTER TABLE public.wwtp_rkl_submissions
  DROP CONSTRAINT IF EXISTS wwtp_rkl_submissions_status_check;

ALTER TABLE public.wwtp_rkl_submissions
  ADD CONSTRAINT wwtp_rkl_submissions_status_check
  CHECK (
    status IN (
      'baru_diajukan', 'menunggu_reviewer', 'sedang_diperiksa', 'perlu_perbaikan',
      'revisi_dikirim', 'menunggu_ketua_tim', 'menunggu_direktur',
      'disetujui', 'ditolak', 'selesai', 'ditarik'
    )
  );
