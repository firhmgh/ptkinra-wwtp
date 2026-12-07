"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  Upload,
  FileText,
  ShieldCheck,
  X,
  AlertTriangle,
  RefreshCw,
  Ban,
  ExternalLink,
  Pencil,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";
import { tanggalWib, ROLE_LABELS } from "@/lib/format";
import { RKL_EVENT_LABEL, rklStatusMeta, formatBytes, RKL_MAX_BYTES } from "@/lib/rkl-ui";
import { Chip } from "@/components/kinra/Chip";
import { KinraToast } from "@/components/kinra/KinraToast";
import { uploadRklPdf } from "@/components/rkl/uploadRklPdf";
import { RklSidangPanel } from "@/components/rkl/RklSidangPanel";

export interface DetailSub {
  id: string;
  register_number: string;
  tenant_id: string;
  tenant_name: string;
  tenant_code: string;
  submission_type: string;
  project_title: string;
  status: string;
  revision_round: number;
  locked_by_user_id: string | null;
  locked_by_name: string | null;
  submitted_at: string;
  sidang_date?: string | null;
  sidang_time?: string | null;
  sidang_location?: string | null;
  sidang_notes?: string | null;
  sidang_scheduled_at?: string | null;
  sidang_scheduled_by_name?: string | null;
  sidang_invitation_number?: string | null;
  sidang_invitation_subject?: string | null;
  sidang_invitation_note?: string | null;
  sidang_invitation_sent_at?: string | null;
  sidang_invitation_by_name?: string | null;
}
export interface DetailDoc {
  id: string;
  version_number: number;
  original_filename: string;
  original_size_bytes: number;
  uploaded_by_name: string;
  created_at: string;
  doc_category?: string;
}
export interface DetailEvent {
  id: string;
  occurred_at: string;
  action_code: string;
  actor_name: string;
  actor_role: string;
  note: string | null;
  filename: string | null;
  version: number | null;
  status_before: string | null;
  status_after: string | null;
}

interface Props {
  user: SessionUser;
  sub: DetailSub;
  docs: DetailDoc[];
  invitationDocs?: DetailDoc[];
  events: DetailEvent[];
  canReview: boolean;
  canApproveKetua: boolean;
  canManageSidang?: boolean;
}

const EVENT_TONE: Record<string, string> = {
  RKL_UPLOAD: "bg-brand",
  RKL_REPLACE_FILE: "bg-brand",
  RKL_REUPLOAD: "bg-brand",
  RKL_CLAIM: "bg-[var(--line-2)]",
  RKL_REVIEWER_ACCEPT: "bg-brand",
  RKL_ACCEPT: "bg-brand",
  RKL_KETUA_APPROVE: "bg-[var(--good)]",
  RKL_SIDANG_SCHEDULE: "bg-brand",
  RKL_SIDANG_RESCHEDULE: "bg-brand",
  RKL_SIDANG_INVITATION: "bg-[var(--good)]",
  RKL_RETURN: "bg-[var(--crit)]",
  RKL_KETUA_RETURN: "bg-[var(--crit)]",
  RKL_WITHDRAW: "bg-[var(--crit)]",
};

export function RklDetailClient({
  user,
  sub,
  docs,
  invitationDocs = [],
  events,
  canReview,
  canApproveKetua,
  canManageSidang = false,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Modal state: Reviewer Decision, Ketua Decision, Withdraw, Replace File, Reupload
  const [modalMode, setModalMode] = useState<null | "reviewer" | "ketua" | "withdraw" | "replace">(null);
  const [decision, setDecision] = useState<string>("");
  const [note, setNote] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(sub.project_title);

  const st = rklStatusMeta(sub.status, sub);
  const latestDoc = docs[docs.length - 1] || null;
  const isOwnerTenant = user.role === "tenant" && user.tenant_id === sub.tenant_id;
  const isLocker = sub.locked_by_user_id === user.id;

  const canTenantWithdrawOrReplace = isOwnerTenant && sub.status === "menunggu_reviewer" && !sub.locked_by_user_id;
  const canClaim = canReview && sub.status === "menunggu_reviewer" && !sub.locked_by_user_id;
  const canReviewerDecide = canReview && isLocker && (sub.status === "sedang_diperiksa" || sub.status === "revisi_dikirim");
  const canKetuaDecide = canApproveKetua && sub.status === "menunggu_ketua_tim";
  const canReupload = isOwnerTenant && sub.status === "perlu_perbaikan";
  const canEditTitle =
    isOwnerTenant && (canTenantWithdrawOrReplace || sub.status === "perlu_perbaikan");

  const lastReturn = [...events].reverse().find((e) => e.action_code === "RKL_RETURN" || e.action_code === "RKL_KETUA_RETURN");

  const closeModal = () => {
    setModalMode(null);
    setDecision("");
    setNote("");
    setConfirmStep(false);
    setFile(null);
  };

  const runAction = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/rkl-rpl/${sub.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok || !json.status) throw new Error(json.message || "Aksi gagal.");
      closeModal();
      setReuploadFile(null);
      setFeedback({ type: "ok", msg: "Perubahan berhasil disimpan." });
      router.refresh();
    } catch (e) {
      setFeedback({ type: "err", msg: e instanceof Error ? e.message : "Aksi gagal." });
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceFile = async () => {
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const up = await uploadRklPdf(file);
      setBusy(false);
      await runAction("replace_file", { object_path: up.path, filename: up.filename });
    } catch (e) {
      setFeedback({ type: "err", msg: e instanceof Error ? e.message : "Unggah gagal." });
      setBusy(false);
    }
  };

  const handleReupload = async () => {
    if (!reuploadFile) {
      setFeedback({ type: "err", msg: "Pilih berkas PDF perbaikan." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const up = await uploadRklPdf(reuploadFile);
      setBusy(false);
      await runAction("reupload", { object_path: up.path, filename: up.filename });
    } catch (e) {
      setFeedback({ type: "err", msg: e instanceof Error ? e.message : "Unggah gagal." });
      setBusy(false);
    }
  };

  // Stepper 4 tahap: Pengajuan -> Pemeriksaan Reviewer -> Persetujuan Ketua Tim -> Menunggu Undangan Sidang
  const isWithdrawn = sub.status === "ditarik" || sub.status === "ditolak";
  const isKetuaStage = sub.status === "menunggu_ketua_tim";
  const isApproved = sub.status === "disetujui" || sub.status === "selesai";
  const stages = [
    { no: 1, label: "Pengajuan", done: !isWithdrawn, current: isWithdrawn, sub: isWithdrawn ? "Ditarik" : "Selesai" },
    {
      no: 2,
      label: "Pemeriksaan Reviewer",
      done: isKetuaStage || isApproved,
      current: !isWithdrawn && !isKetuaStage && !isApproved,
      sub:
        isKetuaStage || isApproved
          ? "Selesai"
          : sub.status === "perlu_perbaikan"
          ? "Dikembalikan"
          : sub.status === "menunggu_reviewer"
          ? "Menunggu"
          : "Tahap Aktif",
    },
    {
      no: 3,
      label: "Persetujuan Ketua Tim",
      done: isApproved,
      current: isKetuaStage,
      sub: isApproved ? "Disetujui" : isKetuaStage ? "Tahap Aktif" : "Menunggu",
    },
    {
      no: 4,
      label: "Jadwal & Undangan Sidang",
      done: Boolean(sub.sidang_invitation_sent_at),
      current: isApproved && !sub.sidang_invitation_sent_at,
      sub: sub.sidang_invitation_sent_at
        ? "Undangan Terkirim"
        : sub.sidang_date
        ? "Sidang Dijadwalkan"
        : isApproved
        ? "Menunggu Jadwal"
        : "Menunggu",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Ringkas (Satu Hierarki Jelas, Tanpa Pengulangan) */}
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[240px]">
          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (titleDraft.trim().length < 8) {
                  setFeedback({ type: "err", msg: "Judul kegiatan minimal 8 karakter." });
                  return;
                }
                runAction("edit_title", { project_title: titleDraft.trim() }).then(() =>
                  setEditingTitle(false)
                );
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                minLength={8}
                required
                className="input text-sm font-semibold flex-1 min-w-[220px]"
                autoFocus
              />
              <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                Simpan
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTitleDraft(sub.project_title);
                  setEditingTitle(false);
                }}
                className="btn btn-secondary btn-sm"
              >
                Batal
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-ink leading-snug">{sub.project_title}</h2>
              {canEditTitle && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(sub.project_title);
                    setEditingTitle(true);
                  }}
                  title="Ubah Judul Kegiatan"
                  className="icon-btn shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-muted mt-1">
            <span className="font-mono font-semibold text-brand">{sub.register_number}</span>
            <span className="mx-1.5">·</span>
            <span>{sub.tenant_name}</span>
          </p>
        </div>
        <Chip tone={st.tone} label={st.label} />
      </div>

      {/* Stepper 4 Tahap */}
      <div className="card py-5 px-5">
        <div className="relative flex items-start justify-between gap-2 overflow-x-auto">
          {stages.map((stg, idx) => (
            <div key={stg.no} className="relative flex-1 min-w-[115px] flex flex-col items-center text-center">
              {idx < stages.length - 1 && (
                <div
                  className={`absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-[2px] ${stg.done ? "bg-brand" : "bg-[var(--line-2)]"}`}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  stg.done
                    ? "bg-brand text-white shadow-sm"
                    : stg.current
                    ? "bg-surface border-2 border-brand text-brand ring-4 ring-[color-mix(in_srgb,var(--brand)_15%,transparent)]"
                    : "bg-surface-2 border border-[var(--line-2)] text-muted"
                }`}
              >
                {stg.done ? <Check className="w-4 h-4 stroke-[2.5]" /> : stg.no}
              </div>
              <div className={`mt-2.5 text-xs ${stg.done || stg.current ? "font-bold text-ink" : "font-semibold text-muted"}`}>{stg.label}</div>
              <div className={`font-mono text-[10px] mt-0.5 ${stg.current ? "text-brand font-semibold" : "text-muted"}`}>{stg.sub}</div>
            </div>
          ))}
        </div>
      </div>

      <KinraToast
        message={feedback?.msg ?? null}
        type={feedback?.type ?? "ok"}
        onClose={() => setFeedback(null)}
      />

      {/* Panel Jadwal & Surat Undangan Sidang setelah Ketua Tim menyetujui */}
      {isApproved && (
        <RklSidangPanel
          sub={sub}
          invitationDocs={invitationDocs}
          canManageSidang={canManageSidang}
          busy={busy}
          onRunAction={runAction}
          onError={(msg) => setFeedback({ type: "err", msg })}
        />
      )}

      {/* Catatan pengembalian terakhir */}
      {sub.status === "perlu_perbaikan" && lastReturn?.note && (
        <div className="card border-[var(--crit)] space-y-1">
          <div className="eyebrow">Catatan Pengembalian · Bagian yang Harus Diperbaiki</div>
          <p className="text-sm text-ink whitespace-pre-line">{lastReturn.note}</p>
          <p className="text-[11px] text-muted">
            {lastReturn.actor_name} · {tanggalWib(lastReturn.occurred_at, true)}
          </p>
        </div>
      )}

      {/* Pratinjau Dokumen PDF Langsung (Versi Terbaru yang Diperiksa) */}
      {latestDoc && (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--line)]">
            <div className="min-w-0">
              <div className="eyebrow">Dokumen RKL-RPL · Versi {latestDoc.version_number}</div>
              <h3 className="text-sm font-bold text-ink mt-0.5 truncate">{latestDoc.original_filename}</h3>
              <p className="text-xs text-muted mt-0.5">
                {sub.tenant_name} · {formatBytes(latestDoc.original_size_bytes)} · Diunggah {tanggalWib(latestDoc.created_at, true)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`/api/rkl-rpl/${sub.id}/documents/${latestDoc.id}?mode=inline`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Tab Baru</span>
              </a>
              <a
                href={`/api/rkl-rpl/${sub.id}/documents/${latestDoc.id}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PDF</span>
              </a>
            </div>
          </div>

          <div className="rounded-[12px] overflow-hidden border border-[var(--line)] bg-surface-2">
            <iframe
              src={`/api/rkl-rpl/${sub.id}/documents/${latestDoc.id}?mode=inline`}
              title={`Pratinjau ${latestDoc.original_filename}`}
              className="w-full h-[540px] bg-white"
            />
          </div>
        </div>
      )}

      {/* Panel Tindakan */}
      {(canTenantWithdrawOrReplace || canClaim || canReviewerDecide || canKetuaDecide || canReupload) && (
        <div className="card space-y-4 border-brand/40">
          <div className="eyebrow">Tindakan</div>

          <div className="flex flex-wrap gap-2.5">
            {canTenantWithdrawOrReplace && (
              <>
                <button
                  type="button"
                  onClick={() => setModalMode("replace")}
                  className="btn btn-secondary"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Ganti Dokumen PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode("withdraw")}
                  className="btn btn-danger"
                >
                  <Ban className="w-4 h-4" />
                  <span>Tarik Pengajuan</span>
                </button>
              </>
            )}

            {canClaim && (
              <button type="button" disabled={busy} onClick={() => runAction("claim")} className="btn btn-primary">
                <Lock className="w-4 h-4" />
                <span>Mulai Periksa Dokumen</span>
              </button>
            )}

            {canReviewerDecide && (
              <button
                type="button"
                onClick={() => {
                  setDecision("accept");
                  setModalMode("reviewer");
                }}
                className="btn btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Beri Keputusan Pemeriksaan</span>
              </button>
            )}

            {canKetuaDecide && (
              <button
                type="button"
                onClick={() => {
                  setDecision("ketua_approve");
                  setModalMode("ketua");
                }}
                className="btn btn-primary"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Beri Keputusan Ketua Tim</span>
              </button>
            )}
          </div>

          {canReupload && (
            <div className="space-y-3 pt-2 border-t border-[var(--line)]">
              <div>
                <label className="field-label">Unggah Dokumen Perbaikan (PDF, maks. 50 MB)</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFeedback(f && f.size > RKL_MAX_BYTES ? { type: "err", msg: "Ukuran berkas melebihi batas 50 MB." } : null);
                    setReuploadFile(f);
                  }}
                  className="input"
                />
                {reuploadFile && <p className="text-[11px] text-muted mt-1">{reuploadFile.name} · {formatBytes(reuploadFile.size)}</p>}
              </div>
              <button type="button" disabled={busy || !reuploadFile} onClick={handleReupload} className="btn btn-primary">
                <Upload className="w-4 h-4" />
                <span>{busy ? "Mengunggah..." : "Unggah Ulang Dokumen"}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Kronologi & Dokumen */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="card lg:col-span-3">
          <h3 className="text-base font-bold text-ink mb-4">Kronologi Proses</h3>
          {events.length === 0 ? (
            <p className="text-xs text-muted">Belum ada aktivitas tercatat.</p>
          ) : (
            <ol className="relative space-y-5">
              {events.map((ev, idx) => (
                <li key={ev.id} className="relative pl-7">
                  {idx < events.length - 1 && (
                    <span className="absolute left-[5px] top-4 bottom-[-20px] w-[2px] bg-[var(--line)]" aria-hidden="true" />
                  )}
                  <span className={`absolute left-0 top-1 w-3 h-3 rounded-full ${EVENT_TONE[ev.action_code] || "bg-[var(--line-2)]"}`} />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-sm font-semibold text-ink">{RKL_EVENT_LABEL[ev.action_code] || ev.action_code}</span>
                    <span className="font-mono text-[11px] text-muted">{tanggalWib(ev.occurred_at, true)}</span>
                  </div>
                  <div className="text-xs text-muted mt-0.5">
                    oleh <strong className="text-ink-2">{ev.actor_name}</strong> ({ROLE_LABELS[ev.actor_role as keyof typeof ROLE_LABELS] || ev.actor_role})
                  </div>
                  {ev.status_before && ev.status_after && ev.status_before !== ev.status_after && (
                    <div className="text-[11px] text-muted mt-0.5">
                      Status: <span className="font-semibold text-ink-2">{rklStatusMeta(ev.status_before).label}</span> →{" "}
                      <span className="font-semibold text-brand">{rklStatusMeta(ev.status_after).label}</span>
                    </div>
                  )}
                  {ev.filename && (
                    <div className="text-xs text-ink-2 mt-1">
                      Berkas: {ev.filename}
                      {ev.version ? ` (Versi ${ev.version})` : ""}
                    </div>
                  )}
                  {ev.note && (
                    <div className="mt-1.5 text-xs text-ink bg-surface-2 border border-[var(--line)] rounded-[10px] px-3 py-2 whitespace-pre-line">
                      {ev.note}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="card lg:col-span-2">
          <h3 className="text-base font-bold text-ink mb-4">Dokumen & Versi</h3>
          {docs.length === 0 ? (
            <p className="text-xs text-muted">Belum ada dokumen.</p>
          ) : (
            <ul className="space-y-2.5">
              {[...docs].reverse().map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 p-3 rounded-[10px] border border-[var(--line)] bg-surface-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">{d.original_filename}</div>
                      <div className="text-[11px] text-muted">
                        Versi {d.version_number} · {formatBytes(d.original_size_bytes)} · {tanggalWib(d.created_at, true)}
                      </div>
                      <div className="text-[11px] text-muted">Diunggah oleh {d.uploaded_by_name}</div>
                    </div>
                  </div>
                  <a href={`/api/rkl-rpl/${sub.id}/documents/${d.id}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm shrink-0">
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* MODAL KEPUTUSAN REVIEWER & KETUA TIM */}
      {(modalMode === "reviewer" || modalMode === "ketua") && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="card w-full max-w-xl bg-surface space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--line)]">
              <div>
                <div className="eyebrow">{modalMode === "reviewer" ? "Pemeriksaan Tingkat 1 · Reviewer" : "Persetujuan Tingkat 2 · Ketua Tim"}</div>
                <h3 className="text-base font-bold text-ink mt-0.5">
                  {modalMode === "reviewer" ? "Keputusan Pemeriksaan Reviewer" : "Keputusan Akhir Ketua Tim"}
                </h3>
              </div>
              <button type="button" onClick={closeModal} className="icon-btn"><X className="w-4 h-4" /></button>
            </div>

            {/* Ringkasan Pengajuan */}
            <div className="p-3 rounded-[10px] bg-surface-2 border border-[var(--line)] text-xs space-y-1">
              <div><strong>No. Register:</strong> <span className="font-mono text-brand">{sub.register_number}</span></div>
              <div><strong>Perusahaan:</strong> {sub.tenant_name} ({sub.tenant_code})</div>
              <div><strong>Kegiatan:</strong> {sub.project_title}</div>
              {latestDoc && (
                <div><strong>Dokumen Terbaru:</strong> {latestDoc.original_filename} (Versi {latestDoc.version_number} · {formatBytes(latestDoc.original_size_bytes)})</div>
              )}
            </div>

            {!confirmStep ? (
              <>
                <div className="space-y-2">
                  <div className="field-label">Pilih Keputusan *</div>
                  {modalMode === "reviewer" ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDecision("accept")}
                        className={`p-3 rounded-[10px] border text-left transition-all ${
                          decision === "accept" ? "border-brand bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]" : "border-[var(--line)] hover:bg-surface-2"
                        }`}
                      >
                        <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-brand" /> Diterima
                        </div>
                        <div className="text-[11px] text-muted mt-1">Teruskan ke antrean persetujuan Ketua Tim.</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecision("return")}
                        className={`p-3 rounded-[10px] border text-left transition-all ${
                          decision === "return" ? "border-[var(--crit)] bg-[color-mix(in_srgb,var(--crit)_8%,transparent)]" : "border-[var(--line)] hover:bg-surface-2"
                        }`}
                      >
                        <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <RotateCcw className="w-4 h-4 text-[var(--crit)]" /> Dikembalikan
                        </div>
                        <div className="text-[11px] text-muted mt-1">Kembalikan ke Tenant dengan catatan perbaikan wajib.</div>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDecision("ketua_approve")}
                        className={`p-3 rounded-[10px] border text-left transition-all ${
                          decision === "ketua_approve" ? "border-brand bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]" : "border-[var(--line)] hover:bg-surface-2"
                        }`}
                      >
                        <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-brand" /> Setujui &amp; Lanjutkan ke Undangan Sidang
                        </div>
                        <div className="text-[11px] text-muted mt-1">Konfirmasi persetujuan di sistem; tanda tangan resmi dilakukan secara basah di luar sistem.</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecision("ketua_return")}
                        className={`p-3 rounded-[10px] border text-left transition-all ${
                          decision === "ketua_return" ? "border-[var(--crit)] bg-[color-mix(in_srgb,var(--crit)_8%,transparent)]" : "border-[var(--line)] hover:bg-surface-2"
                        }`}
                      >
                        <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <RotateCcw className="w-4 h-4 text-[var(--crit)]" /> Kembalikan untuk Tindak Lanjut
                        </div>
                        <div className="text-[11px] text-muted mt-1">Kembalikan berkas dengan catatan perbaikan wajib.</div>
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="field-label">
                    Catatan {decision === "return" || decision === "ketua_return" ? "(Wajib, minimal 10 karakter) *" : "(Opsional)"}
                  </label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Tuliskan catatan pemeriksaan atau arahan tindak lanjut..."
                    className="input"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                  <button type="button" onClick={closeModal} className="btn btn-secondary">Batal</button>
                  <button
                    type="button"
                    disabled={!decision || ((decision === "return" || decision === "ketua_return") && note.trim().length < 10)}
                    onClick={() => setConfirmStep(true)}
                    className="btn btn-primary"
                  >
                    Lanjut Konfirmasi
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-[10px] border border-amber-300 bg-amber-50/70 flex items-start gap-2.5 text-xs text-ink">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Konfirmasi Simpan Keputusan</div>
                    <p className="mt-1 text-ink-2">
                      Anda akan menyimpan keputusan{" "}
                      <strong>
                        {decision === "accept"
                          ? "Diterima (Diteruskan ke Ketua Tim)"
                          : decision === "return"
                          ? "Dikembalikan ke Tenant"
                          : decision === "ketua_approve"
                          ? "Setujui & Lanjutkan ke Undangan Sidang"
                          : "Kembalikan untuk Tindak Lanjut"}
                      </strong>
                      . Keputusan ini tercatat permanen pada kronologi audit.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setConfirmStep(false)} disabled={busy} className="btn btn-secondary">Kembali</button>
                  <button type="button" onClick={() => runAction(decision, { note })} disabled={busy} className="btn btn-primary">
                    {busy ? "Menyimpan..." : "Ya, Simpan Keputusan"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL TARIK PENGAJUAN (TENANT) */}
      {modalMode === "withdraw" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="card w-full max-w-md bg-surface space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="eyebrow">Konfirmasi Penarikan</div>
                <h3 className="text-base font-bold text-ink mt-0.5">Tarik Pengajuan {sub.register_number}?</h3>
              </div>
              <button type="button" onClick={closeModal} className="icon-btn"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-ink-2 leading-relaxed">
              Pengajuan akan ditandai sebagai <strong>Ditarik Tenant</strong> dan tidak akan masuk pemeriksaan Reviewer. Riwayat berkas tetap disimpan sebagai jejak audit.
            </p>
            <div>
              <label className="field-label">Alasan Penarikan (Opsional)</label>
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Perlu melengkapi lampiran sebelum diajukan ulang." className="input" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={busy} className="btn btn-secondary">Batal</button>
              <button type="button" onClick={() => runAction("withdraw", { note })} disabled={busy} className="btn btn-danger">
                {busy ? "Memproses..." : "Ya, Tarik Pengajuan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GANTI DOKUMEN PDF (TENANT SEBELUM DIKLAIM) */}
      {modalMode === "replace" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="card w-full max-w-md bg-surface space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="eyebrow">Perbarui Berkas</div>
                <h3 className="text-base font-bold text-ink mt-0.5">Ganti Dokumen PDF</h3>
              </div>
              <button type="button" onClick={closeModal} className="icon-btn"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-ink-2">
              Versi sebelumnya tetap tersimpan di riwayat dokumen. Berkas baru harus berformat PDF maksimal 50 MB.
            </p>
            <div>
              <label className="field-label">Pilih Berkas PDF Baru *</label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="input"
              />
              {file && <p className="text-[11px] text-muted mt-1">{file.name} · {formatBytes(file.size)}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={busy} className="btn btn-secondary">Batal</button>
              <button type="button" onClick={handleReplaceFile} disabled={busy || !file} className="btn btn-primary">
                {busy ? "Mengunggah..." : "Simpan Versi Baru"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
