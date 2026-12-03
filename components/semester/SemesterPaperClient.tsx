"use client";

import React, { useState } from "react";
import { Printer, Download, Pencil, RotateCcw } from "lucide-react";
import type { SemesterReport } from "@/lib/types";
import { angka, tanggalWib } from "@/lib/format";

export function SemesterPaperClient({ report }: { report: SemesterReport }) {
  const defaultBody = `Dengan hormat,\n\nBersama ini kami menyampaikan bahwa Laporan Lingkungan Semester ${report.semester} Tahun ${report.report_year} (Template ${report.template_version}) dari ${report.tenant_name || "[Nama Tenant]"} telah tercatat pada sistem Dashboard WWTP PT Kawasan Industri Nusantara.\n\nRingkasan Data Operasional Aktual Tercatat:\n1. Pemakaian Air Bersih (WTP) : ${angka(report.summary_payload.wtp_m3)} m³\n2. Volume Air Limbah (WWTP)  : ${angka(report.summary_payload.wwtp_m3)} m³\n3. Konsumsi Listrik          : ${angka(report.summary_payload.electricity_kwh)} kWh\n4. Tenaga Kerja Aktual       : ${angka(report.summary_payload.employees_wni)} WNI / ${angka(report.summary_payload.employees_wna)} WNA\n\nDemikian dokumen tanda terima / bukti pelaporan lingkungan semesteran ini diterbitkan sebagai bukti sah pelaporan kepada Pengelola Kawasan PT KINRA dan Dinas Lingkungan Hidup (DLH) terkait.`;

  const [editMode, setEditMode] = useState(false);
  const [docNumber, setDocNumber] = useState(report.receipt_number || "[Nomor Bukti Belum Terbit]");
  const [docDate, setDocDate] = useState(
    (report.receipt_issued_at || report.submitted_at || "").slice(0, 10)
  );
  const [tenantName, setTenantName] = useState(report.tenant_name || "[Nama Tenant]");
  const [subject, setSubject] = useState(
    `Laporan Lingkungan Semester ${report.semester} Tahun ${report.report_year} (${report.template_version})`
  );
  const [bodyText, setBodyText] = useState(defaultBody);
  const [verifierName, setVerifierName] = useState(report.verified_by_name || "Asrul Hakim Matondang");
  const [verifierTitle, setVerifierTitle] = useState("Kepala Sub Bagian IPAL");

  const handleReset = () => {
    setDocNumber(report.receipt_number || "[Nomor Bukti Belum Terbit]");
    setDocDate((report.receipt_issued_at || report.submitted_at || "").slice(0, 10));
    setTenantName(report.tenant_name || "[Nama Tenant]");
    setSubject(`Laporan Lingkungan Semester ${report.semester} Tahun ${report.report_year} (${report.template_version})`);
    setBodyText(defaultBody);
    setVerifierName(report.verified_by_name || "Asrul Hakim Matondang");
    setVerifierTitle("Kepala Sub Bagian IPAL");
  };

  const handleDownloadPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("PT KAWASAN INDUSTRI NUSANTARA", 20, 22);
    doc.setFontSize(10);
    doc.text("KEK SEI MANGKEI — LAPORAN LINGKUNGAN SEMESTERAN", 20, 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`No. Bukti : ${docNumber}`, 20, 38);
    doc.text(`Tanggal   : ${tanggalWib(docDate)}`, 20, 44);
    doc.text(`Tenant    : ${tenantName}`, 20, 50);
    doc.text(`Perihal   : ${subject}`, 20, 56);
    doc.line(20, 62, 190, 62);

    const lines = doc.splitTextToSize(bodyText, 170);
    doc.setFontSize(10);
    doc.text(lines, 20, 72);

    doc.text("Diverifikasi Oleh:", 120, 220);
    doc.setFont("helvetica", "bold");
    doc.text(verifierName, 120, 244);
    doc.setFont("helvetica", "normal");
    doc.text(verifierTitle, 120, 250);

    doc.setFontSize(8);
    doc.line(20, 272, 190, 272);
    doc.text(
      "Head Office: Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183",
      20,
      278
    );
    doc.text("Telp: +62 622 96628  |  Web: www.seimangkeisez.com", 20, 283);

    doc.save(`${docNumber.replace(/[^A-Za-z0-9-_]/g, "-")}.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="btn btn-secondary btn-sm"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{editMode ? "Tutup Editor" : "Ubah Isi Laporan Sebelum Cetak"}</span>
          </button>
          {editMode && (
            <button type="button" onClick={handleReset} className="btn btn-secondary btn-sm">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Bawaan</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className="btn btn-secondary btn-sm">
            <Printer className="w-4 h-4" />
            <span>Cetak Langsung</span>
          </button>
          <button type="button" onClick={handleDownloadPdf} className="btn btn-primary btn-sm">
            <Download className="w-4 h-4" />
            <span>Unduh PDF Resmi</span>
          </button>
        </div>
      </div>

      {editMode && (
        <div className="card space-y-3 no-print">
          <div className="eyebrow">Editor Dokumen Laporan Semesteran (Real-Time)</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="field-label text-[10px]">Nomor Bukti Lapor</label>
              <input type="text" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Tanggal</label>
              <input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Nama Tenant</label>
              <input type="text" value={tenantName} onChange={(e) => setTenantName(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="field-label text-[10px]">Perihal / Judul</label>
              <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Nama Verifikator</label>
              <input type="text" value={verifierName} onChange={(e) => setVerifierName(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Jabatan Verifikator</label>
              <input type="text" value={verifierTitle} onChange={(e) => setVerifierTitle(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
          </div>
          <div>
            <label className="field-label text-[10px]">Narasi Isi Dokumen</label>
            <textarea rows={6} value={bodyText} onChange={(e) => setBodyText(e.target.value)} className="input text-xs leading-relaxed" />
          </div>
        </div>
      )}

      <article className="paper">
        <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#008187]">
          <div>
            <div className="text-base font-bold tracking-wide text-[#0f2629]">
              PT KAWASAN INDUSTRI NUSANTARA
            </div>
            <div className="text-xs font-semibold text-[#008187]">
              KEK SEI MANGKEI · SUB BAGIAN IPAL (WWTP)
            </div>
            <div className="text-xs font-bold uppercase mt-1 text-[#34494c]">
              BUKTI PELAPORAN LINGKUNGAN SEMESTERAN
            </div>
          </div>
          <div className="text-right">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/kinra-logo.png" alt="KINRA" className="w-36 h-auto ml-auto mb-2" />
            <div className="text-[11px] font-mono text-[#34494c] space-y-0.5">
              <div>No. Bukti: <strong>{docNumber}</strong></div>
              <div>Periode: S{report.semester} {report.report_year} · Tanggal: {tanggalWib(docDate)}</div>
              <div>
                Status:{" "}
                <span className="px-1.5 py-0.5 border border-[#008187] text-[#008187] font-bold">
                  {report.status.replace(/_/g, " ").toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="my-6 text-sm text-[#0f2629] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#f3f7f7] p-3 rounded border border-[#cbd5e1]">
            <div><strong>Perusahaan / Tenant:</strong> {tenantName}</div>
            <div><strong>Template Baku:</strong> {report.template_version}</div>
            <div className="sm:col-span-2"><strong>Perihal:</strong> {subject}</div>
          </div>
          <div className="whitespace-pre-line leading-relaxed pt-2">{bodyText}</div>
        </div>

        <div className="mt-12 flex justify-end">
          <div className="text-center min-w-[240px] text-xs text-[#0f2629]">
            <div>Sei Mangkei, {tanggalWib(docDate)}</div>
            <div className="font-semibold mt-1">Diverifikasi Oleh,</div>
            <div className="h-16 flex items-center justify-center text-[10px] font-mono text-[#587073] italic">
              [Ruang Tanda Tangan / Kode Verifikasi Digital KINRA]
            </div>
            <div className="font-bold underline">{verifierName}</div>
            <div className="text-[#34494c]">{verifierTitle}</div>
          </div>
        </div>

        <footer className="mt-10 pt-3 border-t border-[#cbd5e1] text-[10.5px] text-[#4d4d4f] space-y-1">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <strong>Head Office:</strong> Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar
              Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183
            </div>
            <div>Telp: +62 622 96628 · www.seimangkeisez.com</div>
          </div>
          <div className="italic text-[10px] text-[#587073]">
            &ldquo;Dilarang Memperbanyak, Atau Menyadur Isi Dari Dokumen Sistem Manajemen Ini Tanpa
            Seizin Dari Top Manajemen PT Kawasan Industri Nusantara.&rdquo; (SOP-BMRTI-08)
          </div>
        </footer>
      </article>
    </div>
  );
}
