"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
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
}: KinraExportActionsProps) {
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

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

        ws.addRow([title]);
        ws.getRow(1).font = { bold: true, size: 13, color: { argb: "FF0B5D69" } };
        ws.addRow([
          `${sourceLabel} | ${periodLabel}${filterSummary ? ` | Filter: ${filterSummary}` : ""} | Dicetak: ${printedAt}`,
        ]);
        ws.getRow(2).font = { italic: true, size: 9, color: { argb: "FF587073" } };
        ws.addRow([]);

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
      </div>

      <KinraToast
        message={toast?.msg ?? null}
        type={toast?.type ?? "ok"}
        onClose={() => setToast(null)}
      />
    </>
  );
}
