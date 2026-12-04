"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Download, Lock, RotateCcw, Upload, FileText } from "lucide-react";
import type { SessionUser } from "@/lib/types";
import { tanggalWib, ROLE_LABELS } from "@/lib/format";
import { RKL_EVENT_LABEL, rklStatusMeta, formatBytes, RKL_MAX_BYTES } from "@/lib/rkl-ui";
import { Chip } from "@/components/kinra/Chip";
import { uploadRklPdf } from "@/components/rkl/uploadRklPdf";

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
}
export interface DetailDoc {
  id: string;
  version_number: number;
  original_filename: string;
  original_size_bytes: number;
  uploaded_by_name: string;
  created_at: string;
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
}

interface Props {
  user: SessionUser;
  sub: DetailSub;
  docs: DetailDoc[];
  events: DetailEvent[];
  canReview: boolean;
}

const EVENT_TONE: Record<string, string> = {
  RKL_UPLOAD: "bg-brand",
  RKL_REUPLOAD: "bg-brand",
  RKL_CLAIM: "bg-[var(--line-2)]",
  RKL_ACCEPT: "bg-[var(--good)]",
  RKL_RETURN: "bg-[var(--crit)]",
};

export function RklDetailClient({ user, sub, docs, events, canReview }: Props) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const st = rklStatusMeta(sub.status);
  const isOwnerTenant = user.role === "tenant" && user.tenant_id === sub.tenant_id;
  const isLocker = sub.locked_by_user_id === user.id;
  const canClaim = canReview && sub.status === "menunggu_reviewer" && !sub.locked_by_user_id;
  const canDecide = canReview && isLocker && (sub.status === "sedang_diperiksa" || sub.status === "revisi_dikirim");
  const canReupload = isOwnerTenant && sub.status === "perlu_perbaikan";
  const lastReturn = [...events].reverse().find((e) => e.action_code === "RKL_RETURN");

  const run = async (action: string, extra: Record<string, unknown> = {}) => {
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
      setNote("");
      setFile(null);
      setFeedback({ type: "ok", msg: "Berhasil disimpan." });
      router.refresh();
    } catch (e) {
      setFeedback({ type: "err", msg: e instanceof Error ? e.message : "Aksi gagal." });
    } finally {
      setBusy(false);
    }
  };

  const handleReturn = () => {
    if (note.trim().length < 10) {
      setFeedback({ type: "err", msg: "Catatan alasan pengembalian wajib diisi (minimal 10 karakter)." });
      return;
    }
    if (window.confirm("Kembalikan dokumen ke Tenant dengan catatan ini?")) run("return", { note });
  };

  const handleAccept = () => {
    if (window.confirm("Nyatakan dokumen ini Diterima? Keputusan tercatat permanen.")) run("accept", { note });
  };

  const handleReupload = async () => {
    if (!file) {
      setFeedback({ type: "err", msg: "Pilih berkas PDF perbaikan." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const up = await uploadRklPdf(file);
      setBusy(false);
      await run("reupload", { object_path: up.path, filename: up.filename });
    } catch (e) {
      setFeedback({ type: "err", msg: e instanceof Error ? e.message : "Unggah gagal." });
      setBusy(false);
    }
  };

  // Stepper 3 tahap sederhana
  const decided = sub.status === "disetujui" || sub.status === "perlu_perbaikan";
  const stages = [
    { no: 1, label: "Pengajuan", done: true, current: false, sub: "Selesai" },
    {
      no: 2,
      label: "Pemeriksaan",
      done: decided,
      current: sub.status === "sedang_diperiksa" || sub.status === "revisi_dikirim" || sub.status === "menunggu_reviewer",
      sub: decided ? "Selesai" : sub.status === "menunggu_reviewer" ? "Menunggu" : "Tahap Aktif",
    },
    {
      no: 3,
      label: sub.status === "perlu_perbaikan" ? "Dikembalikan" : "Diterima",
      done: sub.status === "disetujui",
      current: sub.status === "perlu_perbaikan",
      sub: sub.status === "disetujui" ? "Selesai" : sub.status === "perlu_perbaikan" ? "Perlu Perbaikan" : "Menunggu",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="card flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{sub.register_number} · {sub.tenant_code}</div>
          <h2 className="text-xl font-bold text-ink mt-1">{sub.project_title}</h2>
          <p className="text-xs text-muted mt-1">
            Tenant: <strong className="text-ink">{sub.tenant_name}</strong> · Diajukan: {tanggalWib(sub.submitted_at, true)} ·
            Reviewer: <strong className="text-ink">{sub.locked_by_name || "Belum diperiksa"}</strong>
          </p>
        </div>
        <Chip tone={st.tone} label={st.label} />
      </div>

      {/* Stepper */}
      <div className="card py-5 px-5">
        <div className="relative flex items-start justify-between gap-2">
          {stages.map((stg, idx) => (
            <div key={stg.no} className="relative flex-1 min-w-[100px] flex flex-col items-center text-center">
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

      {/* Catatan pengembalian terakhir untuk Tenant */}
      {sub.status === "perlu_perbaikan" && lastReturn?.note && (
        <div className="card border-[var(--crit)] space-y-1">
          <div className="eyebrow">Catatan Reviewer · Bagian yang Harus Diperbaiki</div>
          <p className="text-sm text-ink whitespace-pre-line">{lastReturn.note}</p>
          <p className="text-[11px] text-muted">
            {lastReturn.actor_name} · {tanggalWib(lastReturn.occurred_at, true)}
          </p>
        </div>
      )}

      {/* Panel aksi */}
      {(canClaim || canDecide || canReupload) && (
        <div className="card space-y-4 border-brand/40">
          <div className="eyebrow">Tindakan</div>

          {canClaim && (
            <button type="button" disabled={busy} onClick={() => run("claim")} className="btn btn-primary">
              <Lock className="w-4 h-4" />
              <span>Mulai Periksa Dokumen</span>
            </button>
          )}

          {canDecide && (
            <>
              <div>
                <label className="field-label">Catatan Reviewer (wajib jika Dikembalikan)</label>
                <textarea
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tuliskan bagian dokumen yang belum sesuai dan perlu diperbaiki oleh Tenant..."
                  className="input"
                />
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" disabled={busy} onClick={handleAccept} className="btn btn-primary">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Diterima</span>
                </button>
                <button type="button" disabled={busy} onClick={handleReturn} className="btn btn-danger">
                  <RotateCcw className="w-4 h-4" />
                  <span>Dikembalikan</span>
                </button>
              </div>
            </>
          )}

          {canReupload && (
            <div className="space-y-3">
              <div>
                <label className="field-label">Dokumen Perbaikan (PDF, maks. 50 MB)</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFeedback(f && f.size > RKL_MAX_BYTES ? { type: "err", msg: "Ukuran berkas melebihi batas 50 MB." } : null);
                    setFile(f);
                  }}
                  className="input"
                />
                {file && <p className="text-[11px] text-muted mt-1">{file.name} · {formatBytes(file.size)}</p>}
              </div>
              <button type="button" disabled={busy || !file} onClick={handleReupload} className="btn btn-primary">
                <Upload className="w-4 h-4" />
                <span>{busy ? "Mengunggah..." : "Unggah Ulang Dokumen"}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Kronologi */}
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
                  {ev.filename && (
                    <div className="text-xs text-ink-2 mt-1">
                      Berkas: {ev.filename}
                      {ev.version ? ` (Versi ${ev.version})` : ""}
                    </div>
                  )}
                  {ev.note && (ev.action_code === "RKL_RETURN" || ev.action_code === "RKL_ACCEPT") && (
                    <div className="mt-1.5 text-xs text-ink bg-surface-2 border border-[var(--line)] rounded-[10px] px-3 py-2 whitespace-pre-line">
                      {ev.note}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Dokumen */}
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
    </div>
  );
}
