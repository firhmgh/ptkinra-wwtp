import type { ChipTone, RklStatus, SlaStatus, UserRole, LetterType } from "./types";

const idNumber = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function angka(val: number | null | undefined, maxDecimals = 0): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "–";
  const fmt = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
  const formatted = fmt.format(Math.abs(val));
  return val < 0 ? `−${formatted}` : formatted;
}

export function persen(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "–";
  return `${angka(val, decimals)}%`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "–";
  if (bytes >= 1_000_000) return `${angka(bytes / 1_000_000, 1)} MB`;
  if (bytes >= 1_000) return `${angka(bytes / 1_000, 1)} KB`;
  return `${idNumber.format(bytes)} B`;
}

export function tanggalWib(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "–";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const opts: Intl.DateTimeFormatOptions = {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    };
    const formatted = new Intl.DateTimeFormat("id-ID", opts).format(d);
    return withTime ? `${formatted} WIB` : formatted;
  } catch {
    return iso;
  }
}

export function excelSafe(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin_it: "Superadmin IT",
  bmrti_it: "BMRTI / Tim TI",
  kasubag_ipal: "Kasubag IPAL",
  reviewer: "Reviewer Tim Pemeriksa",
  ketua_tim: "Ketua Tim",
  tenant: "Tenant",
  manajemen: "Manajemen / Direktur",
  pemasaran: "Pemasaran (BPMPJ)",
  spi: "SPI (BASPI)",
};

export const RKL_STATUS_META: Record<
  RklStatus,
  { label: string; tone: ChipTone; order: number }
> = {
  baru_diajukan: { label: "Baru Diajukan", tone: "info", order: 1 },
  menunggu_reviewer: { label: "Menunggu Reviewer", tone: "warn", order: 2 },
  sedang_diperiksa: { label: "Sedang Diperiksa", tone: "brand", order: 3 },
  perlu_perbaikan: { label: "Perlu Perbaikan", tone: "serious", order: 4 },
  revisi_dikirim: { label: "Revisi Dikirim", tone: "info", order: 5 },
  menunggu_ketua_tim: { label: "Menunggu Ketua Tim", tone: "warn", order: 6 },
  menunggu_direktur: { label: "Menunggu Direktur", tone: "warn", order: 7 },
  disetujui: { label: "Disetujui", tone: "good", order: 8 },
  ditolak: { label: "Ditolak / Batal SLA", tone: "crit", order: 9 },
  selesai: { label: "Selesai", tone: "good", order: 10 },
};

export const SLA_STATUS_META: Record<SlaStatus, { label: string; tone: ChipTone }> = {
  aman: { label: "Aman", tone: "good" },
  waspada: { label: "Waspada", tone: "warn" },
  terlambat: { label: "Terlambat", tone: "crit" },
  sla_terlampaui_10h: { label: "SLA Terlampaui 10H", tone: "crit" },
  selesai: { label: "Selesai", tone: "good" },
  batal: { label: "Batal SLA", tone: "crit" },
};

export const LETTER_TYPE_LABELS: Record<LetterType, string> = {
  undangan: "Surat Undangan Sidang",
  permintaan_perbaikan: "Surat Permintaan Perbaikan",
  pemberitahuan: "Surat Pemberitahuan",
  berita_acara: "Berita Acara",
  keputusan: "Surat Keputusan",
};

export const ISPU_META: Record<string, { label: string; tone: ChipTone }> = {
  baik: { label: "Baik", tone: "good" },
  sedang: { label: "Sedang", tone: "info" },
  tidak_sehat: { label: "Tidak Sehat", tone: "warn" },
  sangat_tidak_sehat: { label: "Sangat Tidak Sehat", tone: "serious" },
  berbahaya: { label: "Berbahaya", tone: "crit" },
};
