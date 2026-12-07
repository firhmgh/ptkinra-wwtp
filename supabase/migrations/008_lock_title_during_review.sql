-- 008_lock_title_during_review.sql
-- Memastikan di level database bahwa project_title hanya dapat diubah
-- saat belum diklaim Reviewer (menunggu_reviewer & locked_by_user_id IS NULL)
-- atau saat dikembalikan untuk perbaikan (perlu_perbaikan).

CREATE OR REPLACE FUNCTION public.wwtp_rkl_lock_title_during_review()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.project_title IS DISTINCT FROM OLD.project_title THEN
    IF NOT (
      (OLD.status = 'menunggu_reviewer' AND OLD.locked_by_user_id IS NULL)
      OR OLD.status = 'perlu_perbaikan'
    ) THEN
      RAISE EXCEPTION 'Judul kegiatan terkunci selama pemeriksaan atau setelah disetujui/ditarik.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wwtp_rkl_lock_title ON public.wwtp_rkl_submissions;
CREATE TRIGGER trg_wwtp_rkl_lock_title
BEFORE UPDATE ON public.wwtp_rkl_submissions
FOR EACH ROW EXECUTE FUNCTION public.wwtp_rkl_lock_title_during_review();
