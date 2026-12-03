"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE_OPTIONS = [10, 15, 20, 30] as const;

interface KinraPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  sourceLabel?: string;
}

export function KinraPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  sourceLabel,
}: KinraPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = totalItems === 0 ? 0 : Math.min(safePage * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted pt-2 border-t border-[var(--line)]">
      <div className="leading-relaxed">
        Menampilkan{" "}
        <strong className="text-ink tnum">
          {start}–{end}
        </strong>{" "}
        dari <strong className="text-ink tnum">{totalItems}</strong> data
        {sourceLabel ? <span> · {sourceLabel}</span> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <label className="flex items-center gap-1.5">
          <span>Tampilkan:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            aria-label="Jumlah data per halaman"
            className="bg-surface-2 border border-[var(--line-2)] rounded-md px-2 py-1 text-ink text-xs"
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="btn btn-secondary btn-sm disabled:opacity-40"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Sebelumnya</span>
        </button>

        <span className="tnum px-1.5 text-ink font-semibold whitespace-nowrap">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="btn btn-secondary btn-sm disabled:opacity-40"
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
