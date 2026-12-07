"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Search, X } from "lucide-react";
import { excelSafe } from "@/lib/format";
import { KinraPagination } from "@/components/kinra/KinraPagination";
import { KinraExportActions } from "@/components/kinra/KinraExportActions";

export interface DataColumn<T> {
  key: string;
  label: string;
  numeric?: boolean;
  sortable?: boolean;
  exportValue?: (row: T) => string | number;
  render: (row: T, index: number) => React.ReactNode;
}

interface KinraDataTableProps<T extends { id?: string | number }> {
  title?: string;
  sourceLabel?: string;
  data: T[];
  columns: DataColumn<T>[];
  searchKeys?: Array<keyof T>;
  searchPlaceholder?: string;
  exportFileName?: string;
  emptyMessage?: string;
  extraFilters?: React.ReactNode;
  onRowClick?: (row: T) => void;
}

export function KinraDataTable<T extends { id?: string | number }>({
  title = "Laporan Dashboard WWTP / IPAL PT KINRA",
  sourceLabel = "Sumber: Database Dashboard WWTP PT KINRA",
  data,
  columns,
  searchKeys,
  searchPlaceholder = "Cari data...",
  exportFileName = "laporan-wwtp-kinra",
  emptyMessage = "Tidak ada data yang cocok dengan filter saat ini.",
  extraFilters,
  onRowClick,
}: KinraDataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  // Reset otomatis ke halaman pertama saat data/filter berubah
  useEffect(() => {
    setPage(1);
  }, [data.length, query]);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selectedRow, setSelectedRow] = useState<T | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) => {
      if (searchKeys && searchKeys.length > 0) {
        return searchKeys.some((k) => String(row[k] ?? "").toLowerCase().includes(q));
      }
      return JSON.stringify(row).toLowerCase().includes(q);
    });
  }, [data, query, searchKeys]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const va = (a as Record<string, unknown>)[sortKey];
      const vb = (b as Record<string, unknown>)[sortKey];
      if (typeof va === "number" && typeof vb === "number") {
        return sortDir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va ?? "").toLowerCase();
      const sb = String(vb ?? "").toLowerCase();
      return sortDir === "asc" ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = sorted.slice(startIdx, startIdx + pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const exportableColumns = useMemo(
    () => columns.filter((c) => c.key !== "aksi" && c.key !== "no"),
    [columns]
  );

  const getExportMatrix = () => {
    const headers = exportableColumns.map((c) => c.label);
    const rows = sorted.map((row) =>
      exportableColumns.map((c) => {
        const val = c.exportValue
          ? c.exportValue(row)
          : String((row as Record<string, unknown>)[c.key] ?? "–");
        return excelSafe(val);
      })
    );
    return { headers, rows };
  };

  const handleRowClick = (row: T) => {
    if (onRowClick) {
      onRowClick(row);
    } else {
      setSelectedRow(row);
    }
  };

  const filterSummary = query.trim() ? `Pencarian "${query.trim()}"` : undefined;

  return (
    <div className="space-y-3">
      {/* Toolbar Horizontal */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              className="input input-with-icon"
            />
          </div>
          {extraFilters}
        </div>

        <KinraExportActions
          title={title}
          sourceLabel={sourceLabel}
          filterSummary={filterSummary}
          exportFileName={exportFileName}
          getExportMatrix={getExportMatrix}
          rowCount={sorted.length}
        />
      </div>

      {/* Tabel Utama */}
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={col.numeric ? "num" : ""}>
                  {col.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-ink"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60 shrink-0" aria-hidden="true" />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-10 text-muted text-xs">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pageRows.map((row, i) => (
                <tr
                  key={row.id ?? startIdx + i}
                  onClick={() => handleRowClick(row)}
                  className="cursor-pointer transition-colors"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.numeric ? "num" : ""}
                      onClick={col.key === "aksi" ? (e) => e.stopPropagation() : undefined}
                    >
                      {col.render(row, startIdx + i)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Reusable Pagination (10 / 15 / 20 / 30) */}
      <KinraPagination
        page={safePage}
        pageSize={pageSize}
        totalItems={sorted.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        sourceLabel={sourceLabel}
      />

      {/* Drawer Detail Record (Saat Baris Diklik) */}
      {selectedRow && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex justify-end"
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="w-full max-w-lg bg-surface h-full shadow-2xl border-l border-[var(--line-2)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--line)] flex items-center justify-between gap-3">
              <div>
                <div className="eyebrow">Detail Record</div>
                <h3 className="text-base font-bold text-ink mt-0.5">{title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="icon-btn"
                aria-label="Tutup detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {exportableColumns.map((col) => (
                <div
                  key={col.key}
                  className="p-3 rounded-smcard bg-surface-2 border border-[var(--line)]"
                >
                  <div className="eyebrow text-[10px] mb-1">{col.label}</div>
                  <div className="text-sm text-ink font-medium break-words">
                    {col.render(selectedRow, 0)}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--line)] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="btn btn-secondary btn-sm"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
