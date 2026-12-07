"use client";

import React, { useState } from "react";
import { Calendar, Clock, MapPin, Mail, Upload, Download, FileText, Pencil, CheckCircle2 } from "lucide-react";
import { tanggalWib } from "@/lib/format";
import { formatBytes } from "@/lib/rkl-ui";
import { uploadRklPdf } from "@/components/rkl/uploadRklPdf";
import type { DetailDoc, DetailSub } from "@/components/rkl/RklDetailClient";

interface RklSidangPanelProps {
  sub: DetailSub;
  invitationDocs: DetailDoc[];
  canManageSidang: boolean;
  busy: boolean;
  onRunAction: (action: string, extra?: Record<string, unknown>) => Promise<void>;
  onError: (msg: string) => void;
}

export function RklSidangPanel({
  sub,
  invitationDocs,
  canManageSidang,
  busy,
  onRunAction,
  onError,
}: RklSidangPanelProps) {
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [sidangDate, setSidangDate] = useState(sub.sidang_date || "");
  const [sidangTime, setSidangTime] = useState(sub.sidang_time || "");
  const [sidangLocation, setSidangLocation] = useState(sub.sidang_location || "");
  const [sidangNotes, setSidangNotes] = useState(sub.sidang_notes || "");

  const [editingInvitation, setEditingInvitation] = useState(false);
  const [invNumber, setInvNumber] = useState(sub.sidang_invitation_number || "");
  const [invSubject, setInvSubject] = useState(
    sub.sidang_invitation_subject || `Undangan Sidang Penilaian RKL-RPL — ${sub.tenant_name}`
  );
  const [invNote, setInvNote] = useState(sub.sidang_invitation_note || "");
  const [invLetterFile, setInvLetterFile] = useState<File | null>(null);
  const [invAttachmentFiles, setInvAttachmentFiles] = useState<File[]>([]);
  const [uploadingInv, setUploadingInv] = useState(false);

  const hasSchedule = Boolean(sub.sidang_date && sub.sidang_time && sub.sidang_location);
  const hasInvitation = Boolean(sub.sidang_invitation_sent_at);

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sidangDate || !sidangTime || sidangLocation.trim().length < 3) {
      onError("Tanggal, jam, dan lokasi sidang wajib diisi lengkap.");
      return;
    }
    await onRunAction("schedule_sidang", {
      sidang_date: sidangDate,
      sidang_time: sidangTime,
      sidang_location: sidangLocation.trim(),
      sidang_notes: sidangNotes.trim() || null,
    });
    setEditingSchedule(false);
  };

  const handleIssueInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSchedule) {
      onError("Tetapkan tanggal, jam, dan lokasi sidang terlebih dahulu.");
      return;
    }
    if (invNumber.trim().length < 3 || invSubject.trim().length < 5) {
      onError("Nomor surat dan perihal surat undangan wajib diisi.");
      return;
    }
    setUploadingInv(true);
    try {
      const attachments: Array<{ object_path: string; filename: string; category: string }> = [];
      if (invLetterFile) {
        const up = await uploadRklPdf(invLetterFile, "sidang_invitation");
        attachments.push({ object_path: up.path, filename: up.filename, category: "surat_undangan_sidang" });
      }
      for (const attFile of invAttachmentFiles) {
        const up = await uploadRklPdf(attFile, "sidang_invitation");
        attachments.push({ object_path: up.path, filename: up.filename, category: "lampiran_undangan_sidang" });
      }
      await onRunAction("issue_invitation", {
        invitation_number: invNumber.trim(),
        invitation_subject: invSubject.trim(),
        invitation_note: invNote.trim() || null,
        attachments,
      });
      setEditingInvitation(false);
      setInvLetterFile(null);
      setInvAttachmentFiles([]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menerbitkan surat undangan sidang.");
    } finally {
      setUploadingInv(false);
    }
  };

  const isWorking = busy || uploadingInv;

  return (
    <div className="card border-[var(--brand)] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="eyebrow">
            {hasInvitation
              ? "Undangan Sidang Terkirim"
              : hasSchedule
              ? "Sidang Dijadwalkan · Siap Penerbitan Surat Undangan"
              : "Menunggu Jadwal Sidang"}
          </div>
          <h3 className="text-base font-bold text-ink mt-0.5">Jadwal &amp; Surat Undangan Sidang RKL-RPL</h3>
        </div>
        {canManageSidang && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isWorking}
              onClick={() => {
                setSidangDate(sub.sidang_date || "");
                setSidangTime(sub.sidang_time || "");
                setSidangLocation(sub.sidang_location || "");
                setSidangNotes(sub.sidang_notes || "");
                setEditingSchedule((v) => !v);
                setEditingInvitation(false);
              }}
              className="btn btn-secondary btn-sm"
            >
              {hasSchedule ? <Pencil className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
              <span>{hasSchedule ? "Perbarui Jadwal Sidang" : "Tetapkan Jadwal Sidang"}</span>
            </button>

            <button
              type="button"
              disabled={isWorking || !hasSchedule}
              title={
                hasSchedule
                  ? "Buat atau perbarui surat undangan sidang beserta lampiran"
                  : "Tetapkan tanggal, jam, dan lokasi sidang terlebih dahulu"
              }
              onClick={() => {
                setInvNumber(sub.sidang_invitation_number || "");
                setInvSubject(
                  sub.sidang_invitation_subject || `Undangan Sidang Penilaian RKL-RPL — ${sub.tenant_name}`
                );
                setInvNote(sub.sidang_invitation_note || "");
                setEditingInvitation((v) => !v);
                setEditingSchedule(false);
              }}
              className="btn btn-primary btn-sm"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{hasInvitation ? "Perbarui Surat Undangan" : "Buat Surat Undangan Sidang"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Ringkasan Jadwal Sidang */}
      {!hasSchedule ? (
        <div className="p-3.5 rounded-[10px] bg-surface-2 border border-[var(--line)] text-xs text-ink-2 leading-relaxed">
          Dokumen telah disetujui oleh Ketua Tim Pemeriksa. Saat ini pengajuan berada pada status{" "}
          <strong className="text-ink">Menunggu Jadwal Sidang</strong>. Jadwal sidang dan surat undangan akan tampil di
          halaman ini setelah ditetapkan oleh pihak PT KINRA.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-[10px] bg-surface-2 border border-[var(--line)]">
            <div className="flex items-center gap-1.5 text-[11px] text-muted font-semibold">
              <Calendar className="w-3.5 h-3.5 text-brand" />
              <span>Tanggal Sidang</span>
            </div>
            <div className="text-sm font-bold text-ink mt-1">{tanggalWib(sub.sidang_date, false)}</div>
          </div>
          <div className="p-3 rounded-[10px] bg-surface-2 border border-[var(--line)]">
            <div className="flex items-center gap-1.5 text-[11px] text-muted font-semibold">
              <Clock className="w-3.5 h-3.5 text-brand" />
              <span>Jam Sidang</span>
            </div>
            <div className="text-sm font-bold text-ink mt-1">{sub.sidang_time} WIB</div>
          </div>
          <div className="p-3 rounded-[10px] bg-surface-2 border border-[var(--line)]">
            <div className="flex items-center gap-1.5 text-[11px] text-muted font-semibold">
              <MapPin className="w-3.5 h-3.5 text-brand" />
              <span>Lokasi Sidang</span>
            </div>
            <div className="text-sm font-bold text-ink mt-1">{sub.sidang_location}</div>
          </div>
          {sub.sidang_notes && (
            <div className="md:col-span-3 p-3 rounded-[10px] bg-surface-2 border border-[var(--line)] text-xs text-ink-2">
              <span className="font-semibold text-ink">Catatan Jadwal: </span>
              {sub.sidang_notes}
            </div>
          )}
          {sub.sidang_scheduled_at && (
            <div className="md:col-span-3 text-[11px] text-muted">
              Jadwal terakhir ditetapkan/diperbarui oleh{" "}
              <strong className="text-ink">{sub.sidang_scheduled_by_name || "Tim KINRA"}</strong> pada{" "}
              {tanggalWib(sub.sidang_scheduled_at, true)}.
            </div>
          )}
        </div>
      )}

      {/* Form Tetapkan / Perbarui Jadwal Sidang (Khusus KINRA Berwenang) */}
      {canManageSidang && editingSchedule && (
        <form
          onSubmit={handleSaveSchedule}
          className="p-4 rounded-[12px] bg-surface-2 border border-[var(--line-2)] space-y-3"
        >
          <div className="text-xs font-bold text-ink">
            {hasSchedule ? "Perbarui Jadwal Sidang" : "Tetapkan Jadwal Sidang"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">Tanggal Sidang *</label>
              <input
                type="date"
                required
                value={sidangDate}
                onChange={(e) => setSidangDate(e.target.value)}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">Jam Sidang (WIB) *</label>
              <input
                type="time"
                required
                value={sidangTime}
                onChange={(e) => setSidangTime(e.target.value)}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">Lokasi Sidang *</label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="Contoh: Ruang Rapat KEK Sei Mangkei Lt. 2"
                value={sidangLocation}
                onChange={(e) => setSidangLocation(e.target.value)}
                className="input text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">Catatan / Agenda (Opsional)</label>
            <textarea
              rows={2}
              value={sidangNotes}
              onChange={(e) => setSidangNotes(e.target.value)}
              placeholder="Catatan tambahan atau agenda sidang..."
              className="input text-xs"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isWorking}
              onClick={() => setEditingSchedule(false)}
              className="btn btn-secondary btn-sm"
            >
              Batal
            </button>
            <button type="submit" disabled={isWorking} className="btn btn-primary btn-sm">
              {isWorking ? "Menyimpan..." : "Simpan Jadwal Sidang"}
            </button>
          </div>
        </form>
      )}

      {/* Form Pembuatan Surat Undangan Sidang & Lampiran (Khusus KINRA Berwenang, setelah jadwal ditetapkan) */}
      {canManageSidang && editingInvitation && hasSchedule && (
        <form
          onSubmit={handleIssueInvitation}
          className="p-4 rounded-[12px] bg-surface-2 border border-[var(--line-2)] space-y-3"
        >
          <div className="text-xs font-bold text-ink">Pembuatan Surat Undangan Sidang &amp; Lampiran</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">Nomor Surat Undangan *</label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="Contoh: 012/KINRA-WWTP/XII/2026"
                value={invNumber}
                onChange={(e) => setInvNumber(e.target.value)}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">Perihal *</label>
              <input
                type="text"
                required
                minLength={5}
                value={invSubject}
                onChange={(e) => setInvSubject(e.target.value)}
                className="input text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted mb-1">
              Keterangan / Instruksi untuk Tenant (Opsional)
            </label>
            <textarea
              rows={2}
              value={invNote}
              onChange={(e) => setInvNote(e.target.value)}
              placeholder="Contoh: Mohon membawa dokumen presentasi dan daftar hadir tim konsultan."
              className="input text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Unggah Surat Undangan Sidang (PDF, maks. 50 MB)
              </label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setInvLetterFile(e.target.files?.[0] || null)}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1">
                Unggah Lampiran Pendukung (PDF, bisa lebih dari 1)
              </label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={(e) => setInvAttachmentFiles(Array.from(e.target.files || []))}
                className="input text-xs"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isWorking}
              onClick={() => setEditingInvitation(false)}
              className="btn btn-secondary btn-sm"
            >
              Batal
            </button>
            <button type="submit" disabled={isWorking} className="btn btn-primary btn-sm">
              <Upload className="w-3.5 h-3.5" />
              <span>{isWorking ? "Menerbitkan..." : "Terbitkan & Sampaikan ke Tenant"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Tampilan Surat Undangan Sidang & Lampiran (Tampil di KINRA maupun Tenant) */}
      {hasInvitation && (
        <div className="p-4 rounded-[12px] bg-surface-2 border border-[var(--good)] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0" />
            <span>Surat Undangan Sidang Resmi</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted">Nomor Surat: </span>
              <span className="font-mono font-semibold text-ink">{sub.sidang_invitation_number}</span>
            </div>
            <div>
              <span className="text-muted">Perihal: </span>
              <span className="font-semibold text-ink">{sub.sidang_invitation_subject}</span>
            </div>
            {sub.sidang_invitation_note && (
              <div className="sm:col-span-2 text-ink-2">
                <span className="text-muted">Keterangan: </span>
                {sub.sidang_invitation_note}
              </div>
            )}
            <div className="sm:col-span-2 text-[11px] text-muted">
              Diterbitkan oleh <strong className="text-ink">{sub.sidang_invitation_by_name || "Tim KINRA"}</strong>{" "}
              pada {tanggalWib(sub.sidang_invitation_sent_at, true)}.
            </div>
          </div>

          {invitationDocs.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
              <div className="text-[11px] font-semibold text-muted">Dokumen Surat Undangan &amp; Lampiran:</div>
              <div className="space-y-1.5">
                {invitationDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[8px] bg-surface border border-[var(--line)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-brand shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink truncate">{doc.original_filename}</div>
                        <div className="text-[10.5px] text-muted">
                          {doc.doc_category === "surat_undangan_sidang" ? "Surat Undangan" : "Lampiran"} ·{" "}
                          {formatBytes(doc.original_size_bytes)} · {tanggalWib(doc.created_at, true)}
                        </div>
                      </div>
                    </div>
                    <a
                      href={`/api/rkl-rpl/${sub.id}/documents/${doc.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PDF</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
