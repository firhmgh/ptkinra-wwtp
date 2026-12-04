import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/AppShell";
import { ROLE_LABELS } from "@/lib/format";
import { BookOpen, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PanduanPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const isTenant = session.role === "tenant";
  const isReviewer = session.role === "reviewer" || session.role === "kasubag_ipal";
  const isKetua = session.role === "ketua_tim";

  const sections = [
    {
      title: "1. Masuk Sistem & Keamanan Akun",
      items: [
        "Pengguna internal PT KINRA masuk menggunakan NIK SAP, sedangkan Tenant masuk menggunakan Email resmi terdaftar.",
        "Pada login pertama, sistem mewajibkan penggantian kata sandi awal melalui halaman Ubah Kata Sandi.",
        "Sesi aktif akan keluar otomatis setelah 10 menit tanpa aktivitas untuk menjaga keamanan data.",
      ],
    },
    ...(isTenant
      ? [
          {
            title: "2. Pengajuan & Revisi RKL-RPL Rinci (Tenant)",
            items: [
              "Buka menu RKL-RPL & Keranjang, klik 'Ajukan RKL-RPL Baru' untuk mendaftarkan permohonan.",
              "Jika berkas berstatus Perlu Perbaikan, buka detail berkas untuk membaca catatan resmi pemeriksa dan unggah revisi sebelum batas SLA 10 hari kerja.",
              "Revisi yang dikirim akan otomatis kembali ke reviewer pemeriksa sebelumnya.",
            ],
          },
        ]
      : []),
    ...(isReviewer
      ? [
          {
            title: "2. Keranjang Review & Pemeriksaan Administratif (Reviewer)",
            items: [
              "Buka submenu 'Menunggu Pemeriksaan' di sidebar untuk melihat berkas baru yang belum diklaim.",
              "Klik 'Klaim' (Atomic Claim & Lock) agar berkas terkunci atas nama Anda dan tidak diperiksa ganda.",
              "Periksa kelengkapan dokumen: jika kurang, kembalikan ke Tenant dengan catatan wajib minimal 20 karakter; jika lengkap, nyatakan 'Lengkap & Benar' agar naik ke Ketua Tim.",
            ],
          },
        ]
      : []),
    ...(isKetua
      ? [
          {
            title: "2. Persetujuan Ketua Tim (Segregation of Duty)",
            items: [
              "Buka submenu 'Menunggu Ketua' di sidebar untuk melihat berkas yang telah dinyatakan Lengkap & Benar oleh reviewer.",
              "Gunakan tombol 'Cetak / Unduh PDF Pengesahan' untuk mencetak dokumen pengesahan yang akan ditandatangani secara manual.",
              "Klik 'Setujui Ketua Tim (SoD)' untuk mengesahkan berkas. Sistem menolak persetujuan apabila akun Ketua sama dengan reviewer pemeriksa.",
            ],
          },
        ]
      : []),
    {
      title: "3. Administrasi Surat Resmi & Laporan Semesteran",
      items: [
        "Buka menu Surat Resmi untuk melihat, mengubah narasi sebelum terbit, mencetak, atau mengunduh PDF surat resmi PT KINRA.",
        "Buka menu Laporan Semesteran untuk memantau status pelaporan S2 2026 dan mencetak Bukti Sudah Melapor Digital (.paper).",
      ],
    },
  ];

  return (
    <AppShell
      user={session}
      eyebrow="Bantuan & Dokumentasi"
      pageTitle="Panduan Pengguna Dashboard WWTP / IPAL PT KINRA"
    >
      <div className="space-y-4">
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-tosca/15 text-tosca flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-ink">
                Panduan Disesuaikan untuk Peran: {ROLE_LABELS[session.role]}
              </div>
              <div className="text-xs text-muted">
                Menampilkan petunjuk kerja sesuai fitur dan kewenangan akun {session.full_name}.
              </div>
            </div>
          </div>
        </div>

        {sections.map((sec) => (
          <div key={sec.title} className="card space-y-2.5">
            <h2 className="text-sm font-bold text-ink">{sec.title}</h2>
            <ul className="space-y-2">
              {sec.items.map((it, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-ink-2 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-tosca shrink-0 mt-0.5" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
