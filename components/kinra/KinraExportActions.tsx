"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import { KinraToast } from "@/components/kinra/KinraToast";

export type ExportFormat = "csv" | "xlsx" | "pdf";

export interface ExportMatrix {
  headers: string[];
  rows: Array<Array<string | number>>;
}

export interface KinraExportActionsProps {
  title: string;
  sourceLabel?: string;
  periodLabel?: string;
  filterSummary?: string;
  exportFileName: string;
  getExportMatrix: () => ExportMatrix;
  rowCount: number;
}

export function KinraExportActions({
  title,
  sourceLabel = "Sumber: Database Dashboard WWTP PT KINRA",
  periodLabel = "Periode Aktif: S2 2026",
  filterSummary,
  exportFileName,
  getExportMatrix,
  rowCount,
}: KinraExportActionsProps) {
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  const previewData = useMemo(() => {
    if (!previewOpen) return null;
    return getExportMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewOpen, rowCount, filterSummary]);

  const metaLine = [
    sourceLabel,
    periodLabel,
    filterSummary ? `Filter: ${filterSummary}` : null,
    `Total: ${rowCount} baris`,
    `Dicetak: ${new Date().toLocaleString("id-ID")} WIB`,
  ]
    .filter(Boolean)
    .join(" • ");

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const executeDownload = async (fmt: ExportFormat) => {
    if (exporting) return;
    const { headers, rows } = getExportMatrix();
    if (rows.length === 0) {
      setToast({
        msg: "Tidak ada data yang dapat diekspor sesuai filter atau pencarian saat ini.",
        type: "err",
      });
      return;
    }

    setExporting(fmt);
    try {
      const safeFile = exportFileName.replace(/[^a-zA-Z0-9-_]/g, "-");
      const printedAt = `${new Date().toLocaleString("id-ID")} WIB`;

      if (fmt === "csv") {
        const csvHeaders = ["No", ...headers];
        const lines = [
          csvHeaders.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(","),
          ...rows.map((r, idx) =>
            [idx + 1, ...r]
              .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
              .join(",")
          ),
        ];
        const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
          type: "text/csv;charset=utf-8;",
        });
        triggerDownload(blob, `${safeFile}.csv`);
        setToast({
          msg: `Ekspor CSV berhasil (${rows.length} baris).`,
          type: "ok",
        });
      } else if (fmt === "xlsx") {
        const ExcelJS = (await import("exceljs")).default;
        const wb = new ExcelJS.Workbook();
        wb.creator = "Dashboard WWTP PT KINRA";
        wb.created = new Date();
        const ws = wb.addWorksheet("Laporan");

        // Header informasi laporan
        ws.addRow([title]);
        ws.getRow(1).font = { bold: true, size: 13, color: { argb: "FF0B5D69" } };
        ws.addRow([
          `${sourceLabel} | ${periodLabel}${filterSummary ? ` | Filter: ${filterSummary}` : ""} | Dicetak: ${printedAt}`,
        ]);
        ws.getRow(2).font = { italic: true, size: 9, color: { argb: "FF587073" } };
        ws.addRow([]);

        // Header tabel
        const headerRow = ws.addRow(["No", ...headers]);
        headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
        headerRow.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF008187" },
          };
          cell.alignment = { vertical: "middle", horizontal: "left" };
          cell.border = {
            top: { style: "thin", color: { argb: "FF006E73" } },
            bottom: { style: "thin", color: { argb: "FF006E73" } },
            left: { style: "thin", color: { argb: "FF006E73" } },
            right: { style: "thin", color: { argb: "FF006E73" } },
          };
        });

        // Isi tabel
        rows.forEach((r, idx) => {
          const dataRow = ws.addRow([idx + 1, ...r]);
          dataRow.eachCell((cell) => {
            cell.border = {
              top: { style: "thin", color: { argb: "FFCBD5E1" } },
              bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
              left: { style: "thin", color: { argb: "FFCBD5E1" } },
              right: { style: "thin", color: { argb: "FFCBD5E1" } },
            };
          });
        });

        // Auto-width kolom
        ws.columns.forEach((col, colIdx) => {
          if (colIdx === 0) {
            col.width = 6;
            return;
          }
          const hLen = String(headers[colIdx - 1] ?? "").length;
          const maxData = rows.reduce((max, r) => {
            const len = String(r[colIdx - 1] ?? "").length;
            return Math.max(max, len);
          }, hLen);
          col.width = Math.min(Math.max(maxData + 4, 14), 45);
        });

        const buf = await wb.xlsx.writeBuffer();
        const blob = new Blob([buf], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        triggerDownload(blob, `${safeFile}.xlsx`);
        setToast({
          msg: `Ekspor Excel berhasil (${rows.length} baris).`,
          type: "ok",
        });
      } else {
        const { jsPDF } = await import("jspdf");
        const autoTable = (await import("jspdf-autotable")).default;
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

        doc.setFontSize(12);
        doc.setTextColor(11, 93, 105);
        doc.text("PT KAWASAN INDUSTRI NUSANTARA — DASHBOARD WWTP / IPAL", 14, 13);

        doc.setFontSize(10.5);
        doc.setTextColor(15, 38, 41);
        doc.text(title, 14, 19);

        doc.setFontSize(8);
        doc.setTextColor(88, 112, 115);
        doc.text(
          `${sourceLabel} • ${periodLabel}${filterSummary ? ` • Filter: ${filterSummary}` : ""} • Total: ${rows.length} baris • Dicetak: ${printedAt}`,
          14,
          24
        );

        autoTable(doc, {
          head: [["No", ...headers]],
          body: rows.map((r, idx) => [idx + 1, ...r]),
          startY: 28,
          styles: { fontSize: 7.5, cellPadding: 2.2 },
          headStyles: { fillColor: [0, 129, 135], textColor: 255, fontStyle: "bold" },
          alternateRowStyles: { fillColor: [243, 247, 247] },
          margin: { left: 14, right: 14 },
        });

        doc.save(`${safeFile}.pdf`);
        setToast({
          msg: `Ekspor PDF berhasil (${rows.length} baris).`,
          type: "ok",
        });
      }
    } catch (err) {
      console.error("Gagal mengekspor data:", err);
      setToast({
        msg: `Gagal mengekspor ${fmt.toUpperCase()}. Silakan coba kembali.`,
        type: "err",
      });
    } finally {
      setExporting(null);
    }
  };

  const handleOpenPreview = () => {
    if (rowCount === 0) {
      setToast({
        msg: "Tidak ada data untuk ditampilkan pada pratinjau ekspor.",
        type: "err",
      });
      return;
    }
    setPreviewOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
        <button
          type="button"
          onClick={() => executeDownload("csv")}
          disabled={exporting !== null}
          className="btn btn-secondary btn-sm"
          title="Unduh data aktual dalam format CSV"
        >
          {exporting === "csv" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Ekspor CSV</span>
        </button>

        <button
          type="button"
          onClick={() => executeDownload("xlsx")}
          disabled={exporting !== null}
          className="btn btn-secondary btn-sm"
          title="Unduh data aktual dalam format Excel (.xlsx)"
        >
          {exporting === "xlsx" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Ekspor Excel</span>
        </button>

        <button
          type="button"
          onClick={() => executeDownload("pdf")}
          disabled={exporting !== null}
          className="btn btn-secondary btn-sm"
          title="Unduh data aktual dalam format PDF"
        >
          {exporting === "pdf" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Ekspor PDF</span>
        </button>

        <button
          type="button"
          onClick={handleOpenPreview}
          disabled={exporting !== null}
          className="btn btn-primary btn-sm"
          title="Lihat pratinjau dokumen sebelum mencetak atau mengunduh"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Pratinjau &amp; Ekspor</span>
        </button>
      </div>

      {/* Modal Pratinjau & Ekspor Dokumen */}
      {previewOpen && previewData && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3 no-print">
              <div>
                <div className="eyebrow">Pratinjau Dokumen Sebelum Ekspor</div>
                <h3 className="text-base font-bold text-ink mt-0.5">{title}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => executeDownload("csv")}
                  disabled={exporting !== null}
                  className="btn btn-secondary btn-sm"
                >
                  <FileText className="w-4 h-4" />
                  <span>Unduh CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeDownload("xlsx")}
                  disabled={exporting !== null}
                  className="btn btn-secondary btn-sm"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Unduh Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeDownload("pdf")}
                  disabled={exporting !== null}
                  className="btn btn-primary btn-sm"
                >
                  {exporting === "pdf" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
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
                    <div className="text-[11px] text-[#587073] mt-0.5">{metaLine}</div>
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
                          <th
                            key={h}
                            className="p-2 text-left border border-[#006e73] whitespace-nowrap"
                          >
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

      <KinraToast
        message={toast?.msg ?? null}
        type={toast?.type ?? "ok"}
        onClose={() => setToast(null)}
      />
    </>
  );
}
