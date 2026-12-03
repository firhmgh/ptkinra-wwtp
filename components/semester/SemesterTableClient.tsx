"use client";

import React, { useState } from "react";
import { Printer, X } from "lucide-react";
import type { SemesterReport } from "@/lib/types";
import { angka, tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

export function SemesterTableClient({ reports }: { reports: SemesterReport[] }) {
  const [receiptReport, setReceiptReport] = useState<SemesterReport | null>(null);

  const columns: DataColumn<SemesterReport>[] = [
    {
      key: "tenant_name",
      label: "Tenant",
      render: (r) => <span className="font-semibold text-xs text-ink">{r.tenant_name}</span>,
    },
    {
      key: "report_year",
      label: "Periode",
      exportValue: (r) => `S${r.semester} ${r.report_year}`,
      render: (r) => <span className="font-mono text-xs">S{r.semester} {r.report_year}</span>,
    },
    {
      key: "template_version",
      label: "Template",
      render: (r) => <span className="font-mono text-xs">{r.template_version}</span>,
    },
    {
      key: "submitted_at",
      label: "Tgl Unggah",
      render: (r) => <span className="text-xs whitespace-nowrap">{tanggalWib(r.submitted_at)}</span>,
    },
    {
      key: "status",
      label: "Status Verifikasi",
      render: (r) => (
        <Chip
          tone={
            r.status === "diterima_terbit_bukti"
              ? "good"
              : r.status === "ditolak_format"
              ? "crit"
              : "warn"
          }
          label={r.status.replace(/_/g, " ").toUpperCase()}
        />
      ),
    },
    {
      key: "receipt_number",
      label: "No. Bukti Lapor Digital",
      render: (r) => (
        <span className="font-mono text-xs text-brand font-semibold">
          {r.receipt_number || "–"}
        </span>
      ),
    },
    {
      key: "aksi",
      label: "Aksi",
      sortable: false,
      render: (r) =>
        r.receipt_number ? (
          <button
            type="button"
            onClick={() => setReceiptReport(r)}
            className="btn btn-primary btn-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Bukti Lapor (.paper)</span>
          </button>
        ) : (
          <span className="text-xs text-muted">Menunggu verifikasi</span>
        ),
    },
  ];

  return (
    <>
      <div className="card">
        <KinraDataTable
          title="Laporan Lingkungan Semesteran (Wajib Template Baku S2 2026)"
          data={reports}
          columns={columns}
          searchKeys={["tenant_name", "receipt_number", "template_version"]}
          searchPlaceholder="Cari tenant atau nomor bukti lapor..."
          exportFileName="laporan-semesteran-kinra"
        />
      </div>

      {receiptReport && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setReceiptReport(null)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between no-print">
              <div className="font-bold text-sm text-ink">
                Bukti Sudah Melapor / Tanda Terima Digital ({receiptReport.receipt_number})
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                  <Printer className="w-4 h-4" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button type="button" onClick={() => setReceiptReport(null)} className="icon-btn">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-[var(--page)]">
              <article className="paper">
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008187] mb-5">
                  <div>
                    <div className="text-base font-bold text-[#0f2629]">PT KAWASAN INDUSTRI NUSANTARA</div>
                    <div className="text-xs font-semibold text-[#008187]">KEK SEI MANGKEI · SUB BAGIAN IPAL (WWTP)</div>
                    <div className="text-sm font-bold text-[#0f2629] mt-2">
                      TANDA TERIMA / BUKTI SUDAH MELAPOR LAPORAN LINGKUNGAN SEMESTERAN
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/kinra-logo.png" alt="KINRA" className="w-32 h-auto" />
                </div>
                <div className="space-y-2 text-xs text-[#0f2629]">
                  <div><strong>Nomor Register Bukti:</strong> {receiptReport.receipt_number}</div>
                  <div><strong>Perusahaan / Tenant:</strong> {receiptReport.tenant_name}</div>
                  <div><strong>Periode Pelaporan:</strong> Semester {receiptReport.semester} Tahun {receiptReport.report_year} (Template {receiptReport.template_version})</div>
                  <div><strong>Tanggal Diterima:</strong> {tanggalWib(receiptReport.receipt_issued_at, true)}</div>
                  <div><strong>Verifikator:</strong> {receiptReport.verified_by_name || "Kasubag IPAL"}</div>
                  <div className="pt-2">
                    <strong>Ringkasan Data Aktual Tercatat:</strong> WTP {angka(receiptReport.summary_payload.wtp_m3)} m³ · WWTP {angka(receiptReport.summary_payload.wwtp_m3)} m³ · Listrik {angka(receiptReport.summary_payload.electricity_kwh)} kWh · Karyawan {angka(receiptReport.summary_payload.employees_wni)} WNI / {angka(receiptReport.summary_payload.employees_wna)} WNA.
                  </div>
                </div>
                <div className="mt-8 pt-3 border-t border-[#cbd5e1] text-[10.5px] text-[#4d4d4f]">
                  Dokumen ini diterbitkan secara elektronik oleh sistem Dashboard WWTP PT KINRA sebagai bukti sah pelaporan lingkungan kawasan ke Dinas Lingkungan Hidup (DLH).
                </div>
              </article>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
