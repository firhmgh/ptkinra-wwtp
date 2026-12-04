-- 005_rkl_simple_flow.sql — Alur Sederhana RKL-RPL (Upload → Periksa → Diterima / Dikembalikan → Upload Ulang)
-- Idempoten. Tidak menghapus data/riwayat lama.

-- 1. Bucket privat dokumen RKL-RPL: hanya PDF, maksimal 50 MB.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('rkl-documents', 'rkl-documents', false, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 52428800,
      allowed_mime_types = ARRAY['application/pdf'];

-- 2. Storage RLS: TIDAK ada policy untuk anon/authenticated pada bucket ini.
--    Seluruh akses (unggah via signed upload URL, unduh via signed URL 60 detik)
--    diterbitkan oleh server setelah validasi sesi, role, dan kepemilikan tenant.
DROP POLICY IF EXISTS "rkl_documents_public_read" ON storage.objects;

-- 3. Kronologi tidak dapat dimanipulasi:
--    wwtp_audit_logs & wwtp_rkl_review_notes sudah append-only (trigger wwtp_prevent_mutation, 002).
--    wwtp_documents sudah anti-DELETE (002). Tambahan: larang UPDATE isi file/versi dokumen.
CREATE OR REPLACE FUNCTION public.wwtp_documents_lock_content()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.supabase_object_path IS DISTINCT FROM OLD.supabase_object_path
     OR NEW.version_number IS DISTINCT FROM OLD.version_number
     OR NEW.original_size_bytes IS DISTINCT FROM OLD.original_size_bytes
     OR NEW.uploaded_by_user_id IS DISTINCT FROM OLD.uploaded_by_user_id
     OR NEW.entity_id IS DISTINCT FROM OLD.entity_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Isi dokumen RKL-RPL bersifat permanen dan tidak dapat diubah.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wwtp_documents_lock_content ON public.wwtp_documents;
CREATE TRIGGER trg_wwtp_documents_lock_content
BEFORE UPDATE ON public.wwtp_documents
FOR EACH ROW EXECUTE FUNCTION public.wwtp_documents_lock_content();

-- 4. Indeks kronologi
CREATE INDEX IF NOT EXISTS idx_wwtp_audit_entity_time
  ON public.wwtp_audit_logs (entity_type, entity_id, occurred_at);
