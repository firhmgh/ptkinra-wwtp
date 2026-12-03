"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpDown, Download, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { excelSafe } from "@/lib/format";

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
}

export function KinraDataTable<T extends { id?: string | number }>({
  title,
  sourceLabel = "Sumber: Database Dashboard WWTP PT KINRA (Dataset DEMO)",
  data,
  columns,
  searchKeys,
  searchPlaceholder = "Cari data...",
  exportFileName = "laporan-wwtp-kinra",
  emptyMessage = "Tidak ada data yang cocok dengan filter saat ini.",
  extraFilters,
}: KinraDataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [exportOpen, setExportOpen] = useState(false);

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

  const getExportMatrix = () => {
    const headers = columns.filter((c) => c.key !== "aksi").map((c) => c.label);
    const rows = sorted.map((row) =>
      columns
        .filter((c) => c.key !== "aksi")
        .map((c) => {
          const val = c.exportValue
            ? c.exportValue(row)
            : String((row as Record<string, unknown>)[c.key] ?? "");
          return excelSafe(val);
        })
    );
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = getExportMatrix();
    const lines = [
      headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(","),
      ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportFileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  const handleExportExcel = async () => {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Laporan");
    const { headers, rows } = getExportMatrix();
    ws.addRow(headers);
    rows.forEach((r) => ws.addRow(r));
    ws.getRow(1).font = { bold: true };
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportFileName}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  const handleExportPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(12);
    doc.text(title || "Laporan Dashboard WWTP / IPAL PT KINRA", 14, 15);
    doc.setFontSize(8.5);
    doc.text(`${sourceLabel} • Dicetak: ${new Date().toLocaleString("id-ID")} WIB`, 14, 21);
    const { headers, rows } = getExportMatrix();
    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 26,
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [0, 129, 135] },
    });
    doc.save(`${exportFileName}.pdf`);
    setExportOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 max-w-sm">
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
              className="input pl-9"
            />
          </div>
          {extraFilters}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((o) => !o)}
            className="btn btn-secondary btn-sm"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Ekspor</span>
          </button>
          {exportOpen && (
            <div
              className="absolute right-0 mt-1.5 w-44 rounded-smcard bg-surface border border-[var(--line-2)] shadow-xl py-1 z-30"
              role="menu"
            >
              <button
                type="button"
                onClick={handleExportPdf}
                className="w-full text-left px-3 py-2 text-xs hover:bg-surface-2"
              >
                Ekspor PDF (.pdf)
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="w-full text-left px-3 py-2 text-xs hover:bg-surface-2"
              >
                Ekspor Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full text-left px-3 py-2 text-xs hover:bg-surface-2"
              >
                Ekspor CSV (.csv)
              </button>
            </div>
          )}
        </div>
      </div>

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
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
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
                <td colSpan={columns.length} className="text-center py-8 text-muted">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pageRows.map((row, i) => (
                <tr key={row.id ?? startIdx + i}>
                  {columns.map((col) => (
                    <td key={col.key} className={col.numeric ? "num" : ""}>
                      {col.render(row, startIdx + i)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted pt-1">
        <div>
          Menampilkan{" "}
          <strong className="text-ink tnum">
            {sorted.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + pageSize, sorted.length)}
          </strong>{" "}
          dari <strong className="text-ink tnum">{sorted.length}</strong> data ·{" "}
          <span>{sourceLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span>Baris:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="bg-surface-2 border border-[var(--line-2)] rounded px-2 py-1 text-ink text-xs"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="icon-btn disabled:opacity-40"
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="tnum px-1 text-ink font-medium">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="icon-btn disabled:opacity-40"
            aria-label="Halaman berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
