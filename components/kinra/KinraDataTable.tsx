"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Download,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Printer,
  FileText,
} from "lucide-react";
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
  onRowClick?: (row: T) => void;
}

export function KinraDataTable<T extends { id?: string | number }>({
  title = "Laporan Dashboard WWTP / IPAL PT KINRA",
  sourceLabel = "Sumber: Database Dashboard WWTP PT KINRA (Dataset DEMO)",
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
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [exportOpen, setExportOpen] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<"pdf" | "xlsx" | "csv" | null>(null);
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

  const executeDownload = async (fmt: "pdf" | "xlsx" | "csv") => {
    const { headers, rows } = getExportMatrix();

    if (fmt === "csv") {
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
    } else if (fmt === "xlsx") {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Laporan");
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
    } else {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "landscape" });
      doc.setFontSize(12);
      doc.text(title, 14, 15);
      doc.setFontSize(8.5);
      doc.text(`${sourceLabel} • Dicetak: ${new Date().toLocaleString("id-ID")} WIB`, 14, 21);
      autoTable(doc, {
        head: [headers],
        body: rows,
        startY: 26,
        styles: { fontSize: 7.5 },
        headStyles: { fillColor: [0, 129, 135] },
      });
      doc.save(`${exportFileName}.pdf`);
    }

    setPreviewFormat(null);
  };

  const openPreview = (fmt: "pdf" | "xlsx" | "csv") => {
    setExportOpen(false);
    setPreviewFormat(fmt);
  };

  const handleRowClick = (row: T) => {
    if (onRowClick) {
      onRowClick(row);
    } else {
      setSelectedRow(row);
    }
  };

  const previewData = useMemo(() => {
    if (!previewFormat) return null;
    return getExportMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewFormat, sorted, exportableColumns]);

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

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen((o) => !o)}
            className="btn btn-secondary btn-sm"
            aria-expanded={exportOpen}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Pratinjau &amp; Ekspor</span>
          </button>
          {exportOpen && (
            <div
              className="absolute right-0 mt-1.5 w-52 rounded-smcard bg-surface border border-[var(--line-2)] shadow-xl py-1 z-40"
              role="menu"
            >
              <button
                type="button"
                onClick={() => openPreview("pdf")}
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-ink hover:bg-surface-2 flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>Pratinjau &amp; Ekspor PDF</span>
              </button>
              <button
                type="button"
                onClick={() => openPreview("xlsx")}
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-ink hover:bg-surface-2 flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>Pratinjau &amp; Ekspor Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => openPreview("csv")}
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-ink hover:bg-surface-2 flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>Pratinjau &amp; Ekspor CSV (.csv)</span>
              </button>
            </div>
          )}
        </div>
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

      {/* Footer Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted pt-1">
        <div className="leading-relaxed">
          Menampilkan{" "}
          <strong className="text-ink tnum">
            {sorted.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + pageSize, sorted.length)}
          </strong>{" "}
          dari <strong className="text-ink tnum">{sorted.length}</strong> data ·{" "}
          <span>{sourceLabel}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="flex items-center gap-1.5">
            <span>Baris:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="bg-surface-2 border border-[var(--line-2)] rounded-md px-2 py-1 text-ink text-xs"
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
          <span className="tnum px-1.5 text-ink font-semibold whitespace-nowrap">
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

      {/* Modal Preview Dokumen Wajib Sebelum Ekspor (PDF / Excel / CSV) */}
      {previewFormat && previewData && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewFormat(null)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3 no-print">
              <div>
                <div className="eyebrow">
                  Pratinjau Dokumen Sebelum Ekspor ({previewFormat.toUpperCase()})
                </div>
                <h3 className="text-base font-bold text-ink mt-0.5">{title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-secondary btn-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeDownload(previewFormat)}
                  className="btn btn-primary btn-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Konfirmasi &amp; Unduh {previewFormat.toUpperCase()}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFormat(null)}
                  className="icon-btn"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 bg-[var(--page)]">
              <div className="paper">
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008187] mb-4">
                  <div>
                    <div className="text-sm font-bold text-[#0f2629]">
                      PT KAWASAN INDUSTRI NUSANTARA
                    </div>
                    <div className="text-[11px] font-semibold text-[#008187]">
                      KEK SEI MANGKEI · DASHBOARD WWTP / IPAL
                    </div>
                    <div className="text-sm font-bold text-[#0f2629] mt-1">{title}</div>
                    <div className="text-[11px] text-[#587073] mt-0.5">
                      {sourceLabel} · Total: {previewData.rows.length} baris · Dicetak:{" "}
                      {new Date().toLocaleString("id-ID")} WIB
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/kinra-logo.png"
                    alt="KINRA"
                    className="w-32 h-auto shrink-0"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11.5px] text-[#0f2629]">
                    <thead>
                      <tr className="bg-[#008187] text-white">
                        <th className="p-2 text-left border border-[#006e73]">No</th>
                        {previewData.headers.map((h) => (
                          <th key={h} className="p-2 text-left border border-[#006e73] whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.rows.slice(0, 50).map((r, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-[#f3f7f7]"}>
                          <td className="p-2 border border-[#cbd5e1] font-mono">{idx + 1}</td>
                          {r.map((cell, ci) => (
                            <td key={ci} className="p-2 border border-[#cbd5e1]">
                              {String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {previewData.rows.length > 50 && (
                    <p className="text-[11px] text-[#587073] mt-2 italic">
                      Menampilkan 50 baris pertama pada pratinjau. Seluruh {previewData.rows.length}{" "}
                      baris akan disertakan saat berkas diunduh.
                    </p>
                  )}
                </div>

                <div className="mt-6 pt-2 border-t border-[#cbd5e1] text-[10px] text-[#4d4d4f] flex flex-wrap justify-between gap-2">
                  <span>
                    Head Office: Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab.
                    Simalungun, Sumatera Utara - 21183
                  </span>
                  <span>+62 622 96628 · www.seimangkeisez.com</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
