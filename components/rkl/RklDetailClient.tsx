"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Lock,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
  Printer,
  X,
} from "lucide-react";
import type {
  RklReviewNote,
  RklStepMaster,
  RklSubmission,
  SessionUser,
  WwtpDocument,
} from "@/lib/types";
import { RKL_STATUS_META, SLA_STATUS_META, formatBytes, tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraTabs } from "@/components/kinra/KinraTabs";

interface Props {
  user: SessionUser;
  initialSubmission: RklSubmission;
  steps: RklStepMaster[];
  initialNotes: RklReviewNote[];
  initialDocs: WwtpDocument[];
}

export function RklDetailClient({
  user,
  initialSubmission,
  steps,
  initialNotes,
  initialDocs,
}: Props) {
  const router = useRouter();
  const [sub, setSub] = useState(initialSubmission);
  const [activeTab, setActiveTab] = useState<"matriks" | "catatan" | "dokumen">("matriks");
  const [showCetakBasah, setShowCetakBasah] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const runAction = async (action: string, extra?: Record<string, unknown>) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/rkl-rpl/${sub.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note, ...extra }),
      });
      const json = await res.json();
      if (res.ok && json.status) {
        setSub(json.data);
        setNote("");
        setFeedback({ type: "ok", msg: json.message });
        router.refresh();
      } else {
        setFeedback({ type: "err", msg: json.message || "Gagal memproses aksi." });
      }
    } finally {
      setBusy(false);
    }
  };

  const stMeta = RKL_STATUS_META[sub.status];
  const slaMeta = SLA_STATUS_META[sub.sla_status];

  const isLocker = sub.locked_by_user_id === user.id;
  const canClaim = user.is_rkl_reviewer && sub.status === "menunggu_reviewer" && !sub.locked_by_user_id;
  const canVerify = isLocker && ["sedang_diperiksa", "revisi_dikirim"].includes(sub.status);
  const canKetua = user.role === "ketua_tim" && sub.status === "menunggu_ketua_tim";
  const canCetakBasah = sub.status === "menunggu_ketua_tim";
  const canTenantRevise = user.role === "tenant" && sub.status === "perlu_perbaikan";
  const canUnlock =
    (user.role === "ketua_tim" || user.role === "superadmin_it") && Boolean(sub.locked_by_user_id);

  // Pemetaan 4 Tahapan Utama Alur RKL-RPL
  const STAGES = [
    { no: 1, label: "1. Pengajuan", min: 1, max: 4 },
    { no: 2, label: "2. Verifikasi", min: 5, max: 9 },
    { no: 3, label: "3. Perbaikan", min: 10, max: 14 },
    { no: 4, label: "4. Persetujuan Ketua", min: 15, max: 16 },
  ];

  const nextActionHint = canClaim
    ? "Tindakan Lanjutan: Klik 'Ambil & Kunci Berkas' untuk memulai pemeriksaan kelengkapan administratif."
    : canVerify
    ? "Tindakan Lanjutan: Periksa kelengkapan dokumen, lalu nyatakan 'Lengkap & Benar' atau 'Kembalikan ke Tenant' dengan catatan wajib."
    : canTenantRevise
    ? "Tindakan Lanjutan: Baca catatan pemeriksa dan unggah dokumen perbaikan sebelum batas SLA 10 hari kerja."
    : canKetua
    ? "Tindakan Lanjutan: Tinjau hasil verifikasi reviewer, cetak atau unduh PDF pengesahan bila diperlukan, lalu berikan persetujuan Ketua Tim (Segregation of Duty)."
    : sub.status === "selesai" || sub.status === "disetujui"
    ? "Status Proses: Persetujuan Lingkungan Kawasan telah diterbitkan. Surat resmi dan arsip tersedia untuk diunduh."
    : "Status Proses: Berkas sedang berada pada tahap penanggung jawab terkait. Pantau progres pada tahapan di bawah.";

  return (
    <div className="space-y-5">
      {/* Header ringkas */}
      <div className="card flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{sub.register_number} · {sub.tenant_code}</div>
          <h2 className="text-xl font-bold text-ink mt-1">{sub.project_title}</h2>
          <p className="text-xs text-muted mt-1">
            Tenant: <strong className="text-ink">{sub.tenant_name}</strong> · Diajukan:{" "}
            {tanggalWib(sub.submitted_at, true)} · Reviewer Pengunci:{" "}
            <strong className="text-ink">{sub.locked_by_name || "Belum diklaim"}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={stMeta.tone} label={stMeta.label} />
          <Chip tone={slaMeta.tone} label={sub.sla_label || slaMeta.label} />
          <Chip tone="brand" label={`Langkah ${sub.current_step_number}/16 (${sub.progress_percent}%)`} />
        </div>
      </div>

      {/* Stepper Horizontal 4 Tahapan Utama (Gaya Progress Stepper KINRA) */}
      <div className="card py-5 px-5 space-y-4">
        <div className="relative flex items-start justify-between gap-2 overflow-x-auto pb-1">
          {STAGES.map((stg, idx) => {
            const isDone = sub.current_step_number > stg.max || sub.status === "selesai" || sub.status === "disetujui";
            const isCurrent =
              sub.current_step_number >= stg.min &&
              sub.current_step_number <= stg.max &&
              sub.status !== "selesai" &&
              sub.status !== "disetujui";
            const isLast = idx === STAGES.length - 1;
            return (
              <div key={stg.no} className="relative flex-1 min-w-[120px] flex flex-col items-center text-center">
                {/* Garis penghubung ke tahap berikutnya */}
                {!isLast && (
                  <div
                    className={`absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-[2px] ${
                      isDone ? "bg-brand" : "bg-[var(--line-2)]"
                    }`}
                    aria-hidden="true"
                  />
                )}
                {/* Lingkaran status */}
                <div
                  className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isDone
                      ? "bg-brand text-white shadow-sm"
                      : isCurrent
                      ? "bg-surface border-2 border-brand text-brand ring-4 ring-[color-mix(in_srgb,var(--brand)_15%,transparent)]"
                      : "bg-surface-2 border border-[var(--line-2)] text-muted"
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4 stroke-[2.5]" /> : stg.no}
                </div>
                <div
                  className={`mt-2.5 text-xs leading-snug ${
                    isCurrent || isDone ? "font-bold text-ink" : "font-semibold text-muted"
                  }`}
                >
                  {stg.label.replace(/^\d+\.\s*/, "")}
                </div>
                <div
                  className={`font-mono text-[10px] mt-0.5 ${
                    isCurrent ? "text-brand font-semibold" : "text-muted"
                  }`}
                >
                  {isDone ? "Selesai" : isCurrent ? "Tahap Aktif" : `Langkah ${stg.min}–${stg.max}`}
                </div>
              </div>
            );
          })}
        </div>
        <div className="text-xs text-ink-2 pt-3 border-t border-[var(--line)]">
          <strong className="text-brand">Panduan Alur:</strong> {nextActionHint}
        </div>
      </div>

      {feedback && (
        <div
          className="card py-3 px-4 text-xs font-semibold"
          style={{
            borderColor: feedback.type === "ok" ? "var(--good)" : "var(--crit)",
            color: feedback.type === "ok" ? "var(--txt-good)" : "var(--txt-bad)",
          }}
        >
          {feedback.msg}
        </div>
      )}

      {/* Panel Aksi Sesuai Role */}
      {(canClaim || canVerify || canKetua || canCetakBasah || canTenantRevise || canUnlock) && (
        <div className="card space-y-4 border-brand/40">
          <div className="eyebrow">Panel Aksi Alur Kerja (Sesuai Role &amp; SoD)</div>

          {(canVerify || canKetua || canUnlock) && (
            <div>
              <label className="field-label">
                Catatan Pemeriksaan / Alasan (Wajib ≥ 20 karakter untuk pengembalian/penolakan)
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tuliskan catatan spesifik pemeriksaan kelengkapan, alasan pengembalian, atau disposisi..."
                className="input"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {canClaim && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("claim")}
                className="btn btn-primary"
              >
                <Lock className="w-4 h-4" />
                <span>Ambil &amp; Kunci Berkas (Atomic Claim &amp; Lock)</span>
              </button>
            )}

            {canVerify && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("verify_complete")}
                  className="btn btn-primary"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Nyatakan Lengkap &amp; Benar → Naik ke Ketua Tim</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("return_revisi")}
                  className="btn btn-danger"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Kembalikan ke Tenant (Wajib Catatan)</span>
                </button>
              </>
            )}

            {canTenantRevise && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("submit_revisi", { filename: `Revisi_${sub.register_number}.pdf` })}
                className="btn btn-primary"
              >
                <Upload className="w-4 h-4" />
                <span>Unggah &amp; Kirim Revisi ke Reviewer Asal</span>
              </button>
            )}

            {canCetakBasah && (
              <button
                type="button"
                onClick={() => setShowCetakBasah(true)}
                className="btn btn-secondary"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak / Unduh PDF Pengesahan</span>
              </button>
            )}

            {canKetua && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("ketua_approve")}
                className="btn btn-primary"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Setujui Ketua Tim (SoD)</span>
              </button>
            )}

            {canUnlock && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("unlock_emergency")}
                className="btn btn-secondary"
              >
                <Unlock className="w-4 h-4" />
                <span>Unlock Darurat (Kembalikan ke Antrean)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Konten Utama Full-Width Horizontal (Tab Horizontal, Tanpa Susunan Kolom Vertikal) */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
          <KinraTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as "matriks" | "catatan" | "dokumen")}
            ariaLabel="Tab detail RKL-RPL"
            items={[
              { id: "matriks", label: "Matriks 16 Langkah", count: steps.length },
              { id: "catatan", label: "Riwayat Catatan Pemeriksa", count: initialNotes.length },
              { id: "dokumen", label: "Dokumen & Versi", count: initialDocs.length },
            ]}
          />
        </div>

        {activeTab === "matriks" && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Fase</th>
                  <th>Tahapan Alur Digital (1–16)</th>
                  <th>Penanggung Jawab</th>
                  <th>SLA</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {steps.map((st) => {
                  const done = st.step_number < sub.current_step_number || sub.status === "selesai";
                  const active = st.step_number === sub.current_step_number && sub.status !== "selesai";
                  return (
                    <tr key={st.step_number}>
                      <td className="font-mono text-xs font-bold whitespace-nowrap">
                        {String(st.step_number).padStart(2, "0")}
                      </td>
                      <td className="text-xs text-muted whitespace-nowrap">{st.phase_label}</td>
                      <td className="text-xs font-medium text-ink">{st.step_title}</td>
                      <td className="font-mono text-xs whitespace-nowrap">{st.responsible_role}</td>
                      <td className="font-mono text-xs whitespace-nowrap">
                        {st.sla_days > 0 ? `${st.sla_days} Hari` : "–"}
                      </td>
                      <td className="whitespace-nowrap">
                        <Chip
                          tone={done ? "good" : active ? "brand" : "na"}
                          label={done ? "Selesai" : active ? "Berjalan" : "Belum"}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "catatan" && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Waktu (WIB)</th>
                  <th>Pemeriksa</th>
                  <th>NIK SAP</th>
                  <th>Putaran</th>
                  <th>Keputusan</th>
                  <th>Catatan Pemeriksaan</th>
                </tr>
              </thead>
              <tbody>
                {initialNotes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-xs text-muted">
                      Belum ada catatan pemeriksaan untuk berkas ini.
                    </td>
                  </tr>
                ) : (
                  initialNotes.map((n) => (
                    <tr key={n.id}>
                      <td className="text-xs whitespace-nowrap">{tanggalWib(n.created_at, true)}</td>
                      <td className="text-xs font-semibold text-ink whitespace-nowrap">
                        {n.reviewer_name_snapshot}
                      </td>
                      <td className="font-mono text-xs text-muted whitespace-nowrap">
                        {n.reviewer_nik_snapshot || "–"}
                      </td>
                      <td className="font-mono text-xs whitespace-nowrap">#{n.revision_round}</td>
                      <td className="whitespace-nowrap">
                        <Chip tone="brand" label={n.decision.replace(/_/g, " ")} />
                      </td>
                      <td className="text-xs text-ink-2">{n.note_text}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "dokumen" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-muted">
                Setiap dokumen menggunakan format halaman penuh A4 (konsisten dengan template Surat Resmi PT KINRA).
              </div>
              <Link
                href={`/rkl-rpl/${sub.id}/dokumen/lembar-verifikasi`}
                className="btn btn-primary btn-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Pratinjau Lembar Verifikasi (A4)</span>
              </Link>
            </div>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Nama Berkas</th>
                    <th>Versi &amp; Cap</th>
                    <th className="num">Ukuran</th>
                    <th>Status Arsip</th>
                    <th>Tanggal Unggah</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {initialDocs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-xs text-muted">
                        Belum ada berkas unggahan. Gunakan tombol &ldquo;Pratinjau Lembar Verifikasi (A4)&rdquo; di atas untuk generate dokumen otomatis.
                      </td>
                    </tr>
                  ) : (
                    initialDocs.map((d) => (
                      <tr key={d.id}>
                        <td className="text-xs font-semibold text-ink">{d.original_filename}</td>
                        <td className="whitespace-nowrap">
                          <Chip
                            tone={d.control_stamp === "KADALUARSA" ? "na" : "good"}
                            label={`v${d.version_number} · ${d.control_stamp}`}
                          />
                        </td>
                        <td className="num">{formatBytes(d.original_size_bytes)}</td>
                        <td className="whitespace-nowrap">
                          <Chip
                            tone={d.storage_status === "archived_onedrive" ? "brand" : "info"}
                            label={d.storage_status.replace(/_/g, " ").toUpperCase()}
                          />
                        </td>
                        <td className="text-xs whitespace-nowrap">{tanggalWib(d.created_at)}</td>
                        <td>
                          <Link
                            href={`/rkl-rpl/${sub.id}/dokumen/${d.id}`}
                            className="btn btn-primary btn-sm"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Pratinjau / PDF</span>
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Pratinjau & Cetak Lembar Pengesahan (Status Menunggu Ketua Tim) */}
      {showCetakBasah && canCetakBasah && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowCetakBasah(false)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between no-print">
              <div className="font-bold text-sm text-ink">
                Lembar Pengesahan Dokumen — {sub.register_number}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                  <Printer className="w-4 h-4" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button type="button" onClick={() => setShowCetakBasah(false)} className="icon-btn">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-[var(--page)]">
              <article className="paper">
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008187] mb-5">
                  <div>
                    <div className="text-base font-bold text-[#0f2629]">PT KAWASAN INDUSTRI NUSANTARA</div>
                    <div className="text-xs font-semibold text-[#008187]">KEK SEI MANGKEI · TIM PEMERIKSA RKL-RPL RINCI</div>
                    <div className="text-sm font-bold text-[#0f2629] mt-2">
                      LEMBAR PENGESAHAN DOKUMEN — MENUNGGU PERSETUJUAN KETUA TIM
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/kinra-logo.png" alt="KINRA" className="w-32 h-auto" />
                </div>
                <div className="space-y-2 text-xs text-[#0f2629]">
                  <div><strong>Nomor Register:</strong> {sub.register_number}</div>
                  <div><strong>Perusahaan / Tenant:</strong> {sub.tenant_name} ({sub.tenant_code})</div>
                  <div><strong>Judul Kegiatan:</strong> {sub.project_title}</div>
                  <div><strong>Tanggal Pengajuan:</strong> {tanggalWib(sub.submitted_at, true)}</div>
                  <div><strong>Diverifikasi Oleh (Reviewer):</strong> {sub.locked_by_name || "–"} ({sub.locked_by_nik || "–"})</div>
                  <div><strong>Status Saat Ini:</strong> Menunggu Persetujuan Ketua Tim (Langkah {sub.current_step_number}/16)</div>
                </div>
                <div className="mt-12 grid grid-cols-2 gap-8 text-xs text-[#0f2629]">
                  <div className="text-center">
                    <div>Diverifikasi Oleh (Anggota Reviewer),</div>
                    <div className="h-20" />
                    <div className="font-bold underline">{sub.locked_by_name || "[Nama Reviewer]"}</div>
                    <div>NIK SAP: {sub.locked_by_nik || "–"}</div>
                  </div>
                  <div className="text-center">
                    <div>Disetujui Oleh (Ketua Tim),</div>
                    <div className="h-20" />
                    <div className="font-bold underline">Tahan Franciskus Sianturi</div>
                    <div>Kepala Bagian Produksi Kawasan</div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
