"use client";

import React from "react";
import { Printer, Download } from "lucide-react";
import type { OfficialLetter } from "@/lib/types";
import { LETTER_TYPE_LABELS, tanggalWib } from "@/lib/format";

export function SuratPaperClient({ letter }: { letter: OfficialLetter }) {
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("PT KAWASAN INDUSTRI NUSANTARA", 20, 22);
    doc.setFontSize(10);
    doc.text("KEK SEI MANGKEI — ADMINISTRASI LINGKUNGAN HIDUP", 20, 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`No. Surat : ${letter.letter_number}`, 20, 38);
    doc.text(`Jenis     : ${LETTER_TYPE_LABELS[letter.letter_type]}`, 20, 44);
    doc.text(`Tanggal   : ${tanggalWib(letter.letter_date)}`, 20, 50);
    doc.text(`Perihal   : ${letter.subject}`, 20, 56);
    doc.text(`Cap       : ${letter.control_stamp}`, 20, 62);
    doc.line(20, 66, 190, 66);

    const lines = doc.splitTextToSize(letter.body_text, 170);
    doc.setFontSize(10);
    doc.text(lines, 20, 76);

    doc.text("Disetujui / Ditandatangani Oleh:", 120, 220);
    doc.setFont("helvetica", "bold");
    doc.text(letter.signatory_name_snapshot, 120, 244);
    doc.setFont("helvetica", "normal");
    doc.text(letter.signatory_title_snapshot, 120, 250);

    doc.setFontSize(8);
    doc.line(20, 272, 190, 272);
    doc.text(
      "Head Office: Jl. Kelapa Sawit II No. 1, Sei Mangkei, Kec. Bosar Maligas, Kab. Simalungun, Sumatera Utara, Indonesia - 21183",
      20,
      278
    );
    doc.text("Telp: +62 622 96628  |  Web: www.seimangkeisez.com", 20, 283);

    doc.save(`${letter.letter_number.replace(/\//g, "-")}.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2 no-print">
        <button type="button" onClick={handlePrint} className="btn btn-secondary">
          <Printer className="w-4 h-4" />
          <span>Cetak Langsung</span>
        </button>
        <button type="button" onClick={handleDownloadPdf} className="btn btn-primary">
          <Download className="w-4 h-4" />
          <span>Unduh PDF Resmi</span>
        </button>
      </div>

      {/* Pratinjau Kertas Terang A4 (.paper) sesuai SOP-BMRTI-03 & SOP-BMRTI-08 */}
      <article className="paper">
        <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#008187]">
          <div>
            <div className="text-base font-bold tracking-wide text-[#0f2629]">
              PT KAWASAN INDUSTRI NUSANTARA
            </div>
            <div className="text-xs font-semibold text-[#008187]">
              KEK SEI MANGKEI · SISTEM MANAJEMEN LINGKUNGAN
            </div>
            <div className="text-xs font-bold uppercase mt-1 text-[#34494c]">
              {LETTER_TYPE_LABELS[letter.letter_type]}
            </div>
          </div>
          <div className="text-right">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/kinra-logo.png"
              alt="KINRA"
              className="w-36 h-auto ml-auto mb-2"
            />
            <div className="text-[11px] font-mono text-[#34494c] space-y-0.5">
              <div>No. Surat: <strong>{letter.letter_number}</strong></div>
              <div>No. Revisi: 00 · Tanggal: {tanggalWib(letter.letter_date)}</div>
              <div>
                Cap:{" "}
                <span className="px-1.5 py-0.5 border border-[#008187] text-[#008187] font-bold">
                  {letter.control_stamp}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="my-6 text-sm text-[#0f2629] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#f3f7f7] p-3 rounded border border-[#cbd5e1]">
            <div><strong>Kepada Yth.:</strong> {letter.tenant_name}</div>
            <div><strong>No. Register RKL:</strong> {letter.register_number || "–"}</div>
            <div className="sm:col-span-2"><strong>Perihal:</strong> {letter.subject}</div>
          </div>

          <div className="whitespace-pre-line leading-relaxed pt-2">{letter.body_text}</div>
        </div>

        <div className="mt-12 flex justify-end">
          <div className="text-center min-w-[240px] text-xs text-[#0f2629]">
            <div>Sei Mangkei, {tanggalWib(letter.letter_date)}</div>
            <div className="font-semibold mt-1">Disetujui / Ditandatangani Oleh,</div>
            <div className="h-16 flex items-center justify-center text-[10px] font-mono text-[#587073] italic">
              [Tanda Tangan / Kode Verifikasi Digital KINRA]
            </div>
            <div className="font-bold underline">{letter.signatory_name_snapshot}</div>
            <div className="text-[#34494c]">{letter.signatory_title_snapshot}</div>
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
