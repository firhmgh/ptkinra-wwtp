-- 006_review_notes_decision_simple_flow.sql
-- Menyesuaikan CHECK constraint keputusan reviewer dengan alur sederhana RKL-RPL:
--   'diterima'     → Dokumen sesuai (Diterima)
--   'dikembalikan' → Dokumen belum sesuai (Dikembalikan, wajib catatan)
--
-- Aman untuk production:
--   * Tidak menghapus / mengubah baris riwayat yang ada.
--   * Nilai lama tetap diizinkan agar riwayat historis (jika ada) tidak melanggar constraint.
--   * Idempoten: dapat dijalankan ulang.
--   * Dijalankan dalam satu transaksi; constraint baru divalidasi terhadap seluruh data lama.

BEGIN;

-- 1. Laporan data historis sebelum perubahan (muncul di output SQL Editor)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT decision, count(*) AS jumlah
    FROM public.wwtp_rkl_review_notes
    GROUP BY decision
  LOOP
    RAISE NOTICE 'Riwayat keputusan: % = % baris', r.decision, r.jumlah;
  END LOOP;
END $$;

-- 2. Ganti constraint keputusan
ALTER TABLE public.wwtp_rkl_review_notes
  DROP CONSTRAINT IF EXISTS wwtp_rkl_review_notes_decision_check;

ALTER TABLE public.wwtp_rkl_review_notes
  ADD CONSTRAINT wwtp_rkl_review_notes_decision_check CHECK (
    decision IN (
      -- Alur resmi terbaru
      'diterima',
      'dikembalikan',
      -- Nilai lama (hanya untuk menjaga keabsahan riwayat; tidak dipakai aplikasi lagi)
      'lengkap_benar', 'kembalikan_revisi', 'setujui_ketua', 'kembalikan_ke_reviewer',
      'catatan_sidang', 'disetujui_direktur', 'ditolak_direktur', 'unlock_alih_tugas'
    )
  );

-- 3. Indeks untuk penelusuran catatan per pengajuan & keputusan
CREATE INDEX IF NOT EXISTS idx_rkl_notes_sub_decision
  ON public.wwtp_rkl_review_notes (submission_id, decision, created_at);

COMMENT ON COLUMN public.wwtp_rkl_review_notes.decision IS
  'Keputusan reviewer. Alur aktif: diterima | dikembalikan. Nilai lain hanya riwayat lama.';

COMMIT;
