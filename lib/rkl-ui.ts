import type { ChipTone } from "@/lib/types";

export const RKL_SIMPLE_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  menunggu_reviewer: { label: "Menunggu Pemeriksaan", tone: "warn" },
  sedang_diperiksa: { label: "Sedang Diperiksa", tone: "brand" },
  perlu_perbaikan: { label: "Dikembalikan", tone: "serious" },
  revisi_dikirim: { label: "Diunggah Ulang · Menunggu Pemeriksaan", tone: "info" },
  menunggu_ketua_tim: { label: "Menunggu Persetujuan Ketua Tim", tone: "warn" },
  disetujui: { label: "Menunggu Jadwal Sidang", tone: "warn" },
  ditarik: { label: "Ditarik Tenant", tone: "crit" },
  ditolak: { label: "Ditarik / Dibatalkan", tone: "crit" },
};

export function rklStatusMeta(
  status: string,
  sidang?: { sidang_date?: string | null; sidang_invitation_sent_at?: string | null }
) {
  if (status === "disetujui") {
    if (sidang?.sidang_invitation_sent_at) {
      return { label: "Undangan Sidang Terkirim", tone: "good" as ChipTone };
    }
    if (sidang?.sidang_date) {
      return { label: "Sidang Dijadwalkan", tone: "info" as ChipTone };
    }
    return { label: "Menunggu Jadwal Sidang", tone: "warn" as ChipTone };
  }
  return RKL_SIMPLE_STATUS[status] || { label: status, tone: "info" as ChipTone };
}

export const RKL_EVENT_LABEL: Record<string, string> = {
  RKL_UPLOAD: "Dokumen diunggah",
  RKL_REPLACE_FILE: "Dokumen diganti sebelum pemeriksaan",
  RKL_WITHDRAW: "Pengajuan ditarik oleh Tenant",
  RKL_CLAIM: "Pemeriksaan dimulai oleh Reviewer",
  RKL_REVIEWER_ACCEPT: "Reviewer: Diterima → Diteruskan ke Ketua Tim",
  RKL_ACCEPT: "Reviewer: Diterima → Diteruskan ke Ketua Tim",
  RKL_RETURN: "Reviewer: Dikembalikan ke Tenant",
  RKL_REUPLOAD: "Dokumen perbaikan diunggah ulang",
  RKL_KETUA_APPROVE: "Ketua Tim: Disetujui → Menunggu Jadwal Sidang",
  RKL_KETUA_RETURN: "Ketua Tim: Dikembalikan untuk Tindak Lanjut",
  RKL_SIDANG_SCHEDULE: "Jadwal sidang ditetapkan oleh KINRA",
  RKL_SIDANG_RESCHEDULE: "Jadwal sidang diperbarui oleh KINRA",
  RKL_SIDANG_INVITATION: "Surat undangan sidang & lampiran diterbitkan",
};

/** Tab sidebar / filter daftar. */
export const RKL_TABS = {
  semua: (_s: string) => true,
  open: (s: string) => s === "menunggu_reviewer" || s === "revisi_dikirim",
  ketua: (s: string) => s === "menunggu_ketua_tim",
  returned: (s: string) => s === "perlu_perbaikan",
  done: (s: string) => s === "disetujui" || s === "selesai",
} as const;

export const RKL_MAX_BYTES = 50 * 1024 * 1024;

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}
