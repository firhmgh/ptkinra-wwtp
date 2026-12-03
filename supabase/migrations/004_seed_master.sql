-- ==============================================================================
-- 004_seed_master.sql — Master 10 Status, 34 Langkah RKL-RPL, & 5 Template Surat
-- ==============================================================================

-- 1. Master 10 Status Resmi RKL-RPL
INSERT INTO public.wwtp_status_configs (module_code, status_code, display_label, description, chip_tone, sort_order, allowed_next_codes, is_terminal)
VALUES
  ('rkl_rpl', 'baru_diajukan', 'Baru Diajukan', 'Permohonan baru diunggah oleh tenant.', 'info', 1, ARRAY['menunggu_reviewer'], false),
  ('rkl_rpl', 'menunggu_reviewer', 'Menunggu Reviewer', 'Berada di Satu Keranjang Review (OPEN) menunggu klaim 1 dari 4 reviewer.', 'warn', 2, ARRAY['sedang_diperiksa'], false),
  ('rkl_rpl', 'sedang_diperiksa', 'Sedang Diperiksa', 'Dikunci oleh 1 reviewer (Claim & Lock) atau dalam tahap sidang teknis.', 'brand', 3, ARRAY['perlu_perbaikan','menunggu_ketua_tim','menunggu_direktur','ditolak'], false),
  ('rkl_rpl', 'perlu_perbaikan', 'Perlu Perbaikan', 'Dikembalikan ke tenant wajib catatan pemeriksa (SLA 10 hari kerja).', 'serious', 4, ARRAY['revisi_dikirim','ditolak'], false),
  ('rkl_rpl', 'revisi_dikirim', 'Revisi Dikirim', 'Revisi tenant masuk dan otomatis kembali ke reviewer pengunci asal.', 'info', 5, ARRAY['sedang_diperiksa'], false),
  ('rkl_rpl', 'menunggu_ketua_tim', 'Menunggu Ketua Tim', 'Dinyatakan Lengkap & Benar oleh reviewer, menunggu persetujuan SoD Ketua Tim.', 'warn', 6, ARRAY['sedang_diperiksa','menunggu_direktur'], false),
  ('rkl_rpl', 'menunggu_direktur', 'Menunggu Direktur', 'Menunggu undangan sidang, telaah kesimpulan (2 hari), atau SK Direktur (2 hari).', 'warn', 7, ARRAY['perlu_perbaikan','disetujui','ditolak'], false),
  ('rkl_rpl', 'disetujui', 'Disetujui', 'Persetujuan Lingkungan Kawasan telah disetujui dan diterbitkan Direktur.', 'good', 8, ARRAY['selesai'], false),
  ('rkl_rpl', 'ditolak', 'Ditolak / Batal SLA', 'Ditolak secara teknis/administratif atau batal karena melewati batas 10 hari kerja.', 'crit', 9, ARRAY[]::TEXT[], true),
  ('rkl_rpl', 'selesai', 'Selesai', 'SK diserahkan ke tenant, data rencana tersinkron, dan draf lama terarsip OneDrive.', 'good', 10, ARRAY[]::TEXT[], true)
ON CONFLICT (module_code, status_code) DO NOTHING;

-- 2. Master 34 Langkah RKL-RPL Rinci (Kerangka Konfigurabel — TBD-02)
INSERT INTO public.wwtp_rkl_step_master (step_number, phase_code, phase_label, step_title, responsible_role, sla_days, sla_day_type, default_status_code, description)
VALUES
  (1, 'registrasi', 'Fase 1: Pendaftaran & Pengajuan', 'Registrasi akun & validasi profil tenant', 'tenant', 0, 'workday', 'baru_diajukan', 'Validasi profil tenant dan nomor tenant.'),
  (2, 'registrasi', 'Fase 1: Pendaftaran & Pengajuan', 'Pengisian formulir permohonan RKL-RPL Rinci', 'tenant', 0, 'workday', 'baru_diajukan', 'Judul kegiatan, jenis izin, dan data rencana utilitas/karyawan.'),
  (3, 'registrasi', 'Fase 1: Pendaftaran & Pengajuan', 'Pengunggahan Surat Permohonan, RKL-RPL, & Lampiran A/B/C', 'tenant', 0, 'workday', 'baru_diajukan', 'Upload berkas versi v1 dengan checksum SHA-256.'),
  (4, 'registrasi', 'Fase 1: Pendaftaran & Pengajuan', 'Validasi sistem & penerbitan Nomor Register + Tanda Terima', 'system', 0, 'workday', 'menunggu_reviewer', 'Terbit Nomor Register dan Surat Pemberitahuan Tanda Terima.'),
  (5, 'keranjang', 'Fase 2: Keranjang Review', 'Berkas masuk Satu Keranjang Review (OPEN)', 'reviewer', 5, 'workday', 'menunggu_reviewer', 'Tersedia bagi 4 anggota reviewer untuk diambil.'),
  (6, 'keranjang', 'Fase 2: Keranjang Review', 'Atomic Claim & Lock berkas oleh 1 Anggota Reviewer', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Penguncian berkas atomik mencegah pemeriksaan ganda.'),
  (7, 'verifikasi_admin', 'Fase 3: Verifikasi Administratif', 'Pemeriksaan keberadaan Surat Permohonan & identitas tenant', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Cek kesesuaian surat permohonan dan identitas perusahaan.'),
  (8, 'verifikasi_admin', 'Fase 3: Verifikasi Administratif', 'Pemeriksaan kelengkapan Lampiran A, B, C, & teknis awal', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Checklist keberadaan lampiran (Ada/Tidak Ada/Perlu Perbaikan).'),
  (9, 'verifikasi_admin', 'Fase 3: Verifikasi Administratif', 'Pencatatan hasil verifikasi administratif (Lengkap & Benar)', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Catatan verifikasi beridentitas NIK SAP pemeriksa.'),
  (10, 'perbaikan_admin', 'Fase 4: Siklus Perbaikan Adm.', 'Penerbitan Surat Permintaan Perbaikan Administratif', 'reviewer', 5, 'workday', 'perlu_perbaikan', 'Dikirim ke tenant bila terdapat kekurangan administratif.'),
  (11, 'perbaikan_admin', 'Fase 4: Siklus Perbaikan Adm.', 'Penerimaan catatan & hitung mundur SLA 10 hari kerja tenant', 'tenant', 10, 'workday', 'perlu_perbaikan', 'Reminder H-3, H-1, dan deteksi pelampauan 10 hari kerja.'),
  (12, 'perbaikan_admin', 'Fase 4: Siklus Perbaikan Adm.', 'Pengunggahan dokumen revisi administratif oleh Tenant', 'tenant', 10, 'workday', 'revisi_dikirim', 'Unggah versi revisi (v2, v3) tanpa menghapus draf lama.'),
  (13, 'perbaikan_admin', 'Fase 4: Siklus Perbaikan Adm.', 'Pemeriksaan ulang revisi oleh Reviewer pengunci asal', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Otomatis kembali ke reviewer pengunci awal.'),
  (14, 'perbaikan_admin', 'Fase 4: Siklus Perbaikan Adm.', 'Penetapan Lengkap & Benar + Draf Pernyataan Verifikasi', 'reviewer', 5, 'workday', 'menunggu_ketua_tim', 'Berkas naik ke Ketua Tim untuk persetujuan SoD.'),
  (15, 'persetujuan_ketua', 'Fase 5: Persetujuan Ketua (SoD)', 'Peninjauan hasil verifikasi administratif oleh Ketua Tim', 'ketua_tim', 2, 'workday', 'menunggu_ketua_tim', 'Segregation of Duty: wajib beda akun dari reviewer.'),
  (16, 'persetujuan_ketua', 'Fase 5: Persetujuan Ketua (SoD)', 'Keputusan Ketua Tim: Setujui & Lanjut Sidang / Kembalikan', 'ketua_tim', 2, 'workday', 'menunggu_ketua_tim', 'Persetujuan Ketua Tim tercatat secara permanen.'),
  (17, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Penjadwalan Sidang Penilaian Kelayakan Lingkungan Kawasan', 'kasubag_ipal', 5, 'workday', 'sedang_diperiksa', 'Jadwal sidang bersama Tim Ad Hoc, Tenant, dan Konsultan.'),
  (18, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Penyusunan & pengesahan Surat Undangan Sidang via Direktur', 'manajemen', 5, 'workday', 'menunggu_direktur', 'Surat Undangan Sidang resmi ditandatangani Direktur.'),
  (19, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Distribusi Surat Undangan Sidang & konfirmasi kehadiran', 'tenant', 2, 'workday', 'sedang_diperiksa', 'Distribusi digital undangan ke portal tenant.'),
  (20, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Sidang Substansi Teknis: Uji Pengelolaan Air Limbah (WWTP)', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Pengujian neraca air limbah dan kepatuhan baku mutu WWTP.'),
  (21, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Sidang Substansi Teknis: Uji Emisi Udara, Limbah B3, & Dampak', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Evaluasi emisi udara, pengelolaan B3, dan aturan KEK.'),
  (22, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Penyusunan & pengesahan Berita Acara Sidang', 'ketua_tim', 5, 'workday', 'sedang_diperiksa', 'Berita Acara Sidang beserta daftar catatan/rekomendasi.'),
  (23, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Penyusunan Nota Kesimpulan & Rekomendasi ke Direktur (SLA 2H)', 'ketua_tim', 2, 'workday', 'menunggu_direktur', 'Penyampaian kesimpulan kelayakan ke Direktur.'),
  (24, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Telaah Kesimpulan oleh Direktur PT KINRA (SLA 2H)', 'manajemen', 2, 'workday', 'menunggu_direktur', 'Disposisi dan telaah keputusan oleh Direktur.'),
  (25, 'sidang_kelayakan', 'Fase 6: Persiapan & Sidang Kelayakan', 'Penyampaian Hasil Kesimpulan Direktur kepada Tenant (SLA 2H)', 'manajemen', 2, 'workday', 'perlu_perbaikan', 'Surat Pemberitahuan / Permintaan Perbaikan Sidang.'),
  (26, 'revisi_sidang', 'Fase 7: Revisi Pasca-Sidang', 'Perbaikan substansi dokumen RKL-RPL oleh Tenant & Konsultan', 'tenant', 10, 'workday', 'perlu_perbaikan', 'Batas perbaikan pasca-sidang 10 hari kerja.'),
  (27, 'revisi_sidang', 'Fase 7: Revisi Pasca-Sidang', 'Pengunggahan dokumen RKL-RPL revisi final pasca-sidang', 'tenant', 10, 'workday', 'revisi_dikirim', 'Unggah dokumen perbaikan final beserta matriks tanggapan.'),
  (28, 'revisi_sidang', 'Fase 7: Revisi Pasca-Sidang', 'Verifikasi pemenuhan catatan sidang & Berita Acara Final', 'reviewer', 5, 'workday', 'sedang_diperiksa', 'Siklus ulang 5-2-2 hari atau penolakan bila tidak layak.'),
  (29, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Penyusunan draf final SK Persetujuan Lingkungan Kawasan', 'kasubag_ipal', 2, 'workday', 'menunggu_direktur', 'Draf final Surat Keputusan Persetujuan Lingkungan.'),
  (30, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Persetujuan & penandatanganan SK oleh Direktur PT KINRA', 'manajemen', 2, 'workday', 'disetujui', 'SK Persetujuan Lingkungan Kawasan disahkan Direktur.'),
  (31, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Registrasi nomor SK final & penyerahan digital ke Tenant', 'kasubag_ipal', 1, 'workday', 'disetujui', 'SK tersedia di portal tenant sebagai bukti legal DLH.'),
  (32, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Penetapan dokumen final & sinkronisasi data Rencana Tenant', 'system', 0, 'workday', 'selesai', 'Sinkronisasi data rencana air, limbah, listrik, dan karyawan.'),
  (33, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Kompresi & pengarsipan draf lama ke OneDrive (Cap KADALUARSA)', 'bmrti_it', 1, 'workday', 'selesai', 'Arsip OneDrive tanpa menghapus jejak audit (SOP-BMRTI-08).'),
  (34, 'penerbitan', 'Fase 8: Penerbitan Keputusan & Arsip', 'Penutupan berkas, rekap lead time, & penguncian arsip SPI', 'ketua_tim', 0, 'workday', 'selesai', 'Berkas selesai penuh dan siap audit SPI.')
ON CONFLICT (step_number) DO NOTHING;

-- 3. Master 5 Template Surat Resmi PT KINRA (Kop & Alamat Head Office SOP-BMRTI-03/08)
INSERT INTO public.wwtp_letter_templates (letter_type, template_code, template_name, version_code, number_pattern, header_config, body_template, default_signatory_role)
VALUES
  (
    'undangan',
    'TPL-SRT-UND-01',
    'Surat Undangan Sidang Penilaian Kelayakan RKL-RPL Rinci',
    '00',
    'DEMO/KINRA-DIR/UND/{{BULAN_ROMAWI}}/{{TAHUN}}/{{SEQ}}',
    '{"company":"PT KAWASAN INDUSTRI NUSANTARA","zone":"KEK SEI MANGKEI","address":"Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183","phone":"+62 622 96628","website":"www.seimangkeisez.com"}'::jsonb,
    'Dengan hormat,\n\nSehubungan dengan permohonan Persetujuan Lingkungan Kawasan RKL-RPL Rinci Nomor Register {{nomor_register}} untuk kegiatan "{{judul_kegiatan}}" yang diajukan oleh {{nama_tenant}}, bersama ini kami mengundang Bapak/Ibu beserta Konsultan Lingkungan untuk menghadiri Sidang Penilaian Kelayakan Lingkungan Kawasan yang akan dilaksanakan pada:\n\nHari/Tanggal : {{tanggal_sidang}}\nTempat       : {{lokasi_sidang}}\nAgenda       : Pengujian Substansi Teknis Pengelolaan Air Limbah (WWTP), Emisi Udara, Limbah B3, dan Baku Mutu KEK Sei Mangkei.\n\nDemikian surat undangan ini kami sampaikan. Atas perhatian dan kehadirannya kami ucapkan terima kasih.',
    'manajemen'
  ),
  (
    'permintaan_perbaikan',
    'TPL-SRT-PRB-01',
    'Surat Permintaan Perbaikan Dokumen RKL-RPL Rinci',
    '00',
    'DEMO/KINRA-BAPRK/PRB/{{BULAN_ROMAWI}}/{{TAHUN}}/{{SEQ}}',
    '{"company":"PT KAWASAN INDUSTRI NUSANTARA","zone":"KEK SEI MANGKEI","address":"Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183","phone":"+62 622 96628","website":"www.seimangkeisez.com"}'::jsonb,
    'Dengan hormat,\n\nBerdasarkan hasil verifikasi Tim Pemeriksa RKL-RPL Rinci PT Kawasan Industri Nusantara terhadap permohonan Nomor Register {{nomor_register}} ({{judul_kegiatan}}) atas nama {{nama_tenant}}, ditemukan beberapa kekurangan dokumen yang wajib diperbaiki:\n\n{{daftar_catatan_perbaikan}}\n\nSesuai ketentuan Peraturan Pemerintah, batas waktu penyampaian dokumen perbaikan adalah paling lambat 10 (sepuluh) hari kerja sejak surat ini diterbitkan, yaitu tanggal {{batas_sla_10h}}.\n\nDemikian kami sampaikan untuk segera ditindaklanjuti melalui Portal Tenant Dashboard WWTP PT KINRA.',
    'ketua_tim'
  ),
  (
    'pemberitahuan',
    'TPL-SRT-PBR-01',
    'Surat Pemberitahuan / Tanda Terima Registrasi RKL-RPL',
    '00',
    'DEMO/KINRA-BAPRK/PBR/{{BULAN_ROMAWI}}/{{TAHUN}}/{{SEQ}}',
    '{"company":"PT KAWASAN INDUSTRI NUSANTARA","zone":"KEK SEI MANGKEI","address":"Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183","phone":"+62 622 96628","website":"www.seimangkeisez.com"}'::jsonb,
    'Dengan hormat,\n\nDengan ini kami memberitahukan bahwa dokumen permohonan RKL-RPL Rinci dari {{nama_tenant}} untuk kegiatan "{{judul_kegiatan}}" telah resmi teregistrasi pada sistem Dashboard WWTP PT KINRA dengan Nomor Register {{nomor_register}}.\n\nDokumen saat ini telah masuk ke antrean pemeriksaan Tim Pemeriksa RKL-RPL Rinci (SLA verifikasi 5 hari kerja). Bapak/Ibu dapat memantau progres 34 langkah secara langsung melalui Portal Tenant.',
    'kasubag_ipal'
  ),
  (
    'berita_acara',
    'TPL-SRT-BA-01',
    'Berita Acara Verifikasi / Sidang Penilaian Kelayakan RKL-RPL',
    '00',
    'DEMO/KINRA-BAPRK/BA/{{BULAN_ROMAWI}}/{{TAHUN}}/{{SEQ}}',
    '{"company":"PT KAWASAN INDUSTRI NUSANTARA","zone":"KEK SEI MANGKEI","address":"Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183","phone":"+62 622 96628","website":"www.seimangkeisez.com"}'::jsonb,
    'Pada hari ini, tanggal {{tanggal_surat}}, bertempat di KEK Sei Mangkei, telah dilaksanakan pemeriksaan/sidang penilaian kelayakan lingkungan kawasan terhadap dokumen RKL-RPL Rinci Nomor Register {{nomor_register}} untuk kegiatan "{{judul_kegiatan}}" milik {{nama_tenant}}.\n\nHasil Pemeriksaan & Catatan Teknis:\n{{daftar_catatan_perbaikan}}\n\nDemikian Berita Acara ini dibuat dengan sebenarnya sebagai dasar penyampaian kesimpulan kepada Direktur PT Kawasan Industri Nusantara.',
    'ketua_tim'
  ),
  (
    'keputusan',
    'TPL-SRT-SK-01',
    'Surat Keputusan Persetujuan Lingkungan Kawasan (SK-PLK)',
    '00',
    'DEMO/KINRA-DIR/SK-PLK/{{BULAN_ROMAWI}}/{{TAHUN}}/{{SEQ}}',
    '{"company":"PT KAWASAN INDUSTRI NUSANTARA","zone":"KEK SEI MANGKEI","address":"Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183","phone":"+62 622 96628","website":"www.seimangkeisez.com"}'::jsonb,
    'KEPUTUSAN DIREKTUR PT KAWASAN INDUSTRI NUSANTARA\nTENTANG PERSETUJUAN LINGKUNGAN KAWASAN RKL-RPL RINCI\n\nMenimbang hasil verifikasi administratif dan Sidang Penilaian Kelayakan Lingkungan Kawasan terhadap permohonan Nomor Register {{nomor_register}} untuk kegiatan "{{judul_kegiatan}}" yang diajukan oleh {{nama_tenant}}, dengan ini MEMUTUSKAN:\n\nMenetapkan Persetujuan Lingkungan Kawasan RKL-RPL Rinci kepada {{nama_tenant}} sebagai dasar legal pelaksanaan pembangunan/operasional di KEK Sei Mangkei serta pelaporan lingkungan berkala kepada Pengelola Kawasan dan Dinas Lingkungan Hidup (DLH) terkait.',
    'manajemen'
  )
ON CONFLICT (template_code) DO NOTHING;
