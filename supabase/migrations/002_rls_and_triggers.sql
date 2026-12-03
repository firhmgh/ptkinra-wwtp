-- ==============================================================================
-- 002_rls_and_triggers.sql — RLS Deny-by-Default & Trigger Immutable
-- ==============================================================================

-- 1. Aktifkan RLS Deny-by-Default pada seluruh 20 tabel wwtp_*
-- Tidak ada policy publik untuk anon / authenticated; seluruh query diakses
-- melalui server-only Next.js API menggunakan SUPABASE_SERVICE_ROLE_KEY
-- setelah verifikasi sesi JWT, RBAC 9 role, dan isolasi tenant_id.
ALTER TABLE public.wwtp_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_tenant_plots_ref ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_status_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_rkl_step_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_rkl_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_rkl_step_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_rkl_review_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_letter_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_official_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_utility_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_semester_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_audit_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_ispu_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_ispu_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_access_review_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wwtp_backup_restore_logs ENABLE ROW LEVEL SECURITY;

-- 2. Fungsi Trigger Immutable (Append-Only)
CREATE OR REPLACE FUNCTION public.wwtp_prevent_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Operasi % ditolak pada tabel %: data bersifat immutable/append-only sesuai SOP-BMRTI.', TG_OP, TG_TABLE_NAME;
END;
$$;

-- Trigger anti-UPDATE & anti-DELETE pada wwtp_audit_logs
DROP TRIGGER IF EXISTS trg_wwtp_audit_logs_immutable ON public.wwtp_audit_logs;
CREATE TRIGGER trg_wwtp_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.wwtp_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.wwtp_prevent_mutation();

-- Trigger anti-UPDATE & anti-DELETE pada wwtp_rkl_review_notes
DROP TRIGGER IF EXISTS trg_wwtp_review_notes_immutable ON public.wwtp_rkl_review_notes;
CREATE TRIGGER trg_wwtp_review_notes_immutable
  BEFORE UPDATE OR DELETE ON public.wwtp_rkl_review_notes
  FOR EACH ROW EXECUTE FUNCTION public.wwtp_prevent_mutation();

-- Trigger anti-DELETE pada wwtp_documents (Zero-Deletion Traceability)
DROP TRIGGER IF EXISTS trg_wwtp_documents_no_delete ON public.wwtp_documents;
CREATE TRIGGER trg_wwtp_documents_no_delete
  BEFORE DELETE ON public.wwtp_documents
  FOR EACH ROW EXECUTE FUNCTION public.wwtp_prevent_mutation();

-- Trigger anti-ubah isi surat resmi setelah status = 'terbit'
CREATE OR REPLACE FUNCTION public.wwtp_lock_issued_letter()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'terbit' AND (
    NEW.letter_number IS DISTINCT FROM OLD.letter_number
    OR NEW.rendered_html_snapshot IS DISTINCT FROM OLD.rendered_html_snapshot
    OR NEW.subject IS DISTINCT FROM OLD.subject
  ) THEN
    RAISE EXCEPTION 'Surat resmi berstatus TERBIT bersifat immutable dan tidak dapat diubah.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wwtp_letters_lock_issued ON public.wwtp_official_letters;
CREATE TRIGGER trg_wwtp_letters_lock_issued
  BEFORE UPDATE ON public.wwtp_official_letters
  FOR EACH ROW EXECUTE FUNCTION public.wwtp_lock_issued_letter();
