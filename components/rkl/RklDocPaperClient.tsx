"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Pencil, Printer, RotateCcw } from "lucide-react";
import type { RklReviewNote, RklSubmission, WwtpDocument } from "@/lib/types";
import { RKL_STATUS_META, formatBytes, tanggalWib } from "@/lib/format";

interface Props {
  submission: RklSubmission;
  document?: WwtpDocument | null;
  notes: RklReviewNote[];
}

export function RklDocPaperClient({ submission, document: docItem, notes }: Props) {
  const latestNote = notes[0];
  const statusLabel = RKL_STATUS_META[submission.status]?.label || submission.status;
  const defaultTitle = docItem
    ? `Dokumen ${docItem.doc_category.replace(/_/g, " ").toUpperCase()} — ${submission.project_title}`
    : `Lembar Verifikasi & Dokumen RKL-RPL Rinci — ${submission.project_title}`;

  const defaultBody = [
    `Dengan hormat,`,
    ``,
    `Bersama ini disampaikan rincian dokumen pengurusan RKL-RPL Rinci untuk kegiatan "${submission.project_title}" yang diajukan oleh ${submission.tenant_name || "[Nama Tenant Belum Ditetapkan]"} dengan Nomor Register ${submission.register_number}.`,
    ``,
    `Rincian Status & Hasil Pemeriksaan:`,
    `- Tahapan Saat Ini   : Langkah ${submission.current_step_number}/16 (${submission.progress_percent}%)`,
    `- Status Proses      : ${statusLabel}`,
    `- Reviewer Pemeriksa : ${submission.locked_by_name || "[Belum Diklaim]"} ${submission.locked_by_nik ? `(NIK SAP: ${submission.locked_by_nik})` : ""}`,
    `- Nama Berkas        : ${docItem ? `${docItem.original_filename} (v${docItem.version_number} · ${formatBytes(docItem.original_size_bytes)})` : "[Belum Ada Berkas Terlampir]"}`,
    `- Catatan Terakhir   : ${latestNote ? latestNote.note_text : "[Belum Ada Catatan Pemeriksaan]"}`,
    ``,
    `Demikian dokumen ini disusun sebagai bagian dari arsip resmi pengelolaan RKL-RPL Rinci PT Kawasan Industri Nusantara — KEK Sei Mangkei.`,
  ].join("\n");

  const [editMode, setEditMode] = useState(false);
  const [docNumber, setDocNumber] = useState(submission.register_number);
  const [docDate, setDocDate] = useState(
    (docItem?.created_at || submission.submitted_at || "").slice(0, 10)
  );
  const [tenantName, setTenantName] = useState(submission.tenant_name || "[Nama Tenant]");
  const [subject, setSubject] = useState(defaultTitle);
  const [bodyText, setBodyText] = useState(defaultBody);
  const [signatoryName, setSignatoryName] = useState(
    submission.status === "menunggu_ketua_tim" || submission.status === "disetujui"
      ? "Tahan Franciskus Sianturi"
      : submission.locked_by_name || "[Nama Pejabat Belum Ditetapkan]"
  );
  const [signatoryTitle, setSignatoryTitle] = useState(
    submission.status === "menunggu_ketua_tim" || submission.status === "disetujui"
      ? "Kepala Bagian Produksi Kawasan (Ketua Tim)"
      : "Anggota Tim Pemeriksa RKL-RPL"
  );

  const handleReset = () => {
    setDocNumber(submission.register_number);
    setDocDate((docItem?.created_at || submission.submitted_at || "").slice(0, 10));
    setTenantName(submission.tenant_name || "[Nama Tenant]");
    setSubject(defaultTitle);
    setBodyText(defaultBody);
    setSignatoryName(
      submission.status === "menunggu_ketua_tim" || submission.status === "disetujui"
        ? "Tahan Franciskus Sianturi"
        : submission.locked_by_name || "[Nama Pejabat Belum Ditetapkan]"
    );
    setSignatoryTitle(
      submission.status === "menunggu_ketua_tim" || submission.status === "disetujui"
        ? "Kepala Bagian Produksi Kawasan (Ketua Tim)"
        : "Anggota Tim Pemeriksa RKL-RPL"
    );
  };

  const handleDownloadPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("PT KAWASAN INDUSTRI NUSANTARA", 20, 22);
    doc.setFontSize(10);
    doc.text("KEK SEI MANGKEI — DOKUMEN RKL-RPL RINCI", 20, 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`No. Register : ${docNumber}`, 20, 38);
    doc.text(`Tanggal      : ${tanggalWib(docDate)}`, 20, 44);
    doc.text(`Tenant       : ${tenantName}`, 20, 50);
    doc.text(`Perihal      : ${subject}`, 20, 56);
    doc.line(20, 62, 190, 62);

    const lines = doc.splitTextToSize(bodyText, 170);
    doc.setFontSize(10);
    doc.text(lines, 20, 72);

    doc.text("Disetujui / Ditandatangani Oleh:", 120, 220);
    doc.setFont("helvetica", "bold");
    doc.text(signatoryName, 120, 244);
    doc.setFont("helvetica", "normal");
    doc.text(signatoryTitle, 120, 250);

    doc.setFontSize(8);
    doc.line(20, 272, 190, 272);
    doc.text(
      "Head Office: Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183",
      20,
      278
    );
    doc.text("Telp: +62 622 96628  |  Web: www.seimangkeisez.com", 20, 283);

    doc.save(`${docNumber.replace(/[^A-Za-z0-9-_]/g, "-")}-dokumen.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/rkl-rpl/${submission.id}`} className="btn btn-secondary btn-sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Detail RKL-RPL</span>
          </Link>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="btn btn-secondary btn-sm"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{editMode ? "Tutup Editor" : "Ubah Isi Dokumen Sebelum Finalisasi"}</span>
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
          <div className="eyebrow">Editor Dokumen RKL-RPL (Otomatis Memperbarui Pratinjau A4 &amp; PDF)</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="field-label text-[10px]">Nomor Dokumen / Register</label>
              <input type="text" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Tanggal Dokumen</label>
              <input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Nama Tenant</label>
              <input type="text" value={tenantName} onChange={(e) => setTenantName(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="field-label text-[10px]">Perihal / Judul Dokumen</label>
              <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Nama Pejabat Penandatangan</label>
              <input type="text" value={signatoryName} onChange={(e) => setSignatoryName(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
            <div>
              <label className="field-label text-[10px]">Jabatan Penandatangan</label>
              <input type="text" value={signatoryTitle} onChange={(e) => setSignatoryTitle(e.target.value)} className="input min-h-[36px] text-xs" />
            </div>
          </div>
          <div>
            <label className="field-label text-[10px]">Narasi Lengkap Dokumen</label>
            <textarea rows={7} value={bodyText} onChange={(e) => setBodyText(e.target.value)} className="input text-xs leading-relaxed" />
          </div>
        </div>
      )}

      {/* Pratinjau Full-Page A4 (.paper) Konsisten dengan Surat Resmi */}
      <article className="paper">
        <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#008187]">
          <div>
            <div className="text-base font-bold tracking-wide text-[#0f2629]">
              PT KAWASAN INDUSTRI NUSANTARA
            </div>
            <div className="text-xs font-semibold text-[#008187]">
              KEK SEI MANGKEI · TIM PEMERIKSA RKL-RPL RINCI
            </div>
            <div className="text-xs font-bold uppercase mt-1 text-[#34494c]">
              DOKUMEN &amp; LEMBAR VERIFIKASI RKL-RPL RINCI
            </div>
          </div>
          <div className="text-right">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/kinra-logo.png" alt="KINRA" className="w-36 h-auto ml-auto mb-2" />
            <div className="text-[11px] font-mono text-[#34494c] space-y-0.5">
              <div>No. Register: <strong>{docNumber}</strong></div>
              <div>Versi: v{docItem?.version_number || 1} · Tanggal: {tanggalWib(docDate)}</div>
              <div>
                Cap:{" "}
                <span className="px-1.5 py-0.5 border border-[#008187] text-[#008187] font-bold">
                  {docItem?.control_stamp || "SALINAN TERKENDALI"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="my-6 text-sm text-[#0f2629] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#f3f7f7] p-3 rounded border border-[#cbd5e1]">
            <div><strong>Perusahaan / Tenant:</strong> {tenantName}</div>
            <div><strong>Tahapan:</strong> Langkah {submission.current_step_number}/16 ({statusLabel})</div>
            <div className="sm:col-span-2"><strong>Perihal:</strong> {subject}</div>
          </div>
          <div className="whitespace-pre-line leading-relaxed pt-2">{bodyText}</div>
        </div>

        <div className="mt-12 flex justify-end">
          <div className="text-center min-w-[240px] text-xs text-[#0f2629]">
            <div>Sei Mangkei, {tanggalWib(docDate)}</div>
            <div className="font-semibold mt-1">Disetujui / Ditandatangani Oleh,</div>
            <div className="h-16 flex items-center justify-center text-[10px] font-mono text-[#587073] italic">
              [Ruang Tanda Tangan Basah / Verifikasi KINRA]
            </div>
            <div className="font-bold underline">{signatoryName}</div>
            <div className="text-[#34494c]">{signatoryTitle}</div>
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
