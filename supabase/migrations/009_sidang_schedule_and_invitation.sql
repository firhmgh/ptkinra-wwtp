-- 009_sidang_schedule_and_invitation.sql
-- Menambahkan kolom penetapan jadwal sidang & penerbitan surat undangan sidang
-- pada wwtp_rkl_submissions setelah persetujuan Ketua Tim.

ALTER TABLE public.wwtp_rkl_submissions
  ADD COLUMN IF NOT EXISTS sidang_time TEXT,
  ADD COLUMN IF NOT EXISTS sidang_location TEXT,
  ADD COLUMN IF NOT EXISTS sidang_notes TEXT,
  ADD COLUMN IF NOT EXISTS sidang_scheduled_by_user_id UUID REFERENCES public.wwtp_users(id),
  ADD COLUMN IF NOT EXISTS sidang_scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sidang_invitation_number TEXT,
  ADD COLUMN IF NOT EXISTS sidang_invitation_subject TEXT,
  ADD COLUMN IF NOT EXISTS sidang_invitation_note TEXT,
  ADD COLUMN IF NOT EXISTS sidang_invitation_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sidang_invitation_by_user_id UUID REFERENCES public.wwtp_users(id);

NOTIFY pgrst, 'reload schema';
