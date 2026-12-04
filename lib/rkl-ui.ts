import type { ChipTone } from "@/lib/types";

export const RKL_SIMPLE_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  menunggu_reviewer: { label: "Menunggu Pemeriksaan", tone: "warn" },
  sedang_diperiksa: { label: "Sedang Diperiksa", tone: "brand" },
  perlu_perbaikan: { label: "Dikembalikan", tone: "serious" },
  revisi_dikirim: { label: "Diunggah Ulang · Menunggu Pemeriksaan", tone: "info" },
  disetujui: { label: "Diterima", tone: "good" },
};

export function rklStatusMeta(status: string) {
  return RKL_SIMPLE_STATUS[status] || { label: status, tone: "info" as ChipTone };
}

export const RKL_EVENT_LABEL: Record<string, string> = {
  RKL_UPLOAD: "Dokumen diunggah",
  RKL_CLAIM: "Pemeriksaan dimulai",
  RKL_ACCEPT: "Keputusan: Diterima",
  RKL_RETURN: "Keputusan: Dikembalikan",
  RKL_REUPLOAD: "Dokumen diunggah ulang",
};

/** Nilai internal keputusan reviewer (sama di frontend, API, dan database — migration 006). */
export const RKL_DECISION = {
  accept: "diterima",
  return: "dikembalikan",
} as const;
export type RklDecision = (typeof RKL_DECISION)[keyof typeof RKL_DECISION];

/** Tab sidebar / filter daftar. */
export const RKL_TABS = {
  semua: (_s: string) => true,
  open: (s: string) => s === "menunggu_reviewer" || s === "revisi_dikirim",
  returned: (s: string) => s === "perlu_perbaikan",
  done: (s: string) => s === "disetujui",
} as const;

export const RKL_MAX_BYTES = 50 * 1024 * 1024;

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}
