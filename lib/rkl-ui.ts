import type { ChipTone } from "@/lib/types";

export const RKL_SIMPLE_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  menunggu_reviewer: { label: "Menunggu Pemeriksaan", tone: "warn" },
  sedang_diperiksa: { label: "Sedang Diperiksa", tone: "brand" },
  perlu_perbaikan: { label: "Dikembalikan", tone: "serious" },
  revisi_dikirim: { label: "Diunggah Ulang · Menunggu Pemeriksaan", tone: "info" },
  menunggu_ketua_tim: { label: "Menunggu Persetujuan Ketua Tim", tone: "warn" },
  disetujui: { label: "Menunggu Undangan Sidang", tone: "good" },
  ditarik: { label: "Ditarik Tenant", tone: "crit" },
  ditolak: { label: "Ditarik / Dibatalkan", tone: "crit" },
};

export function rklStatusMeta(status: string) {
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
  RKL_KETUA_APPROVE: "Ketua Tim: Disetujui → Menunggu Undangan Sidang",
  RKL_KETUA_RETURN: "Ketua Tim: Dikembalikan untuk Tindak Lanjut",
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
