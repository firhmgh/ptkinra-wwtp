"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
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
  const canDirektur = user.role === "manajemen" && sub.status === "menunggu_direktur";
  const canTenantRevise = user.role === "tenant" && sub.status === "perlu_perbaikan";
  const canUnlock =
    (user.role === "ketua_tim" || user.role === "superadmin_it") && Boolean(sub.locked_by_user_id);

  return (
    <div className="space-y-6">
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
          <Chip tone="brand" label={`Langkah ${sub.current_step_number}/34 (${sub.progress_percent}%)`} />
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
      {(canClaim || canVerify || canKetua || canDirektur || canTenantRevise || canUnlock) && (
        <div className="card space-y-4 border-brand/40">
          <div className="eyebrow">Panel Aksi Alur Kerja (Sesuai Role &amp; SoD)</div>

          {(canVerify || canKetua || canDirektur || canUnlock) && (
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

            {canKetua && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("ketua_approve")}
                className="btn btn-primary"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Setujui Ketua Tim (SoD) → Lanjut Sidang / Direktur</span>
              </button>
            )}

            {canDirektur && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("direktur_approve")}
                  className="btn btn-primary"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Terbitkan Persetujuan Lingkungan Kawasan (SK)</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("direktur_reject")}
                  className="btn btn-danger"
                >
                  <span>Tolak Permohonan</span>
                </button>
              </>
            )}

            {canUnlock && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("unlock_emergency")}
                className="btn btn-secondary"
              >
                <Unlock className="w-4 h-4" />
                <span>Unlock Darurat (Kembalikan ke Keranjang)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid: Matriks 34 Langkah & Catatan/Dokumen */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card lg:col-span-2">
          <h3 className="text-base font-bold text-ink mb-3">
            Matriks Pelacakan 34 Langkah RKL-RPL Rinci
          </h3>
          <div className="table-wrap max-h-[520px] overflow-y-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Fase</th>
                  <th>Tahapan (Konfigurabel TBD-02)</th>
                  <th>PJ</th>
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
                      <td className="font-mono text-xs font-bold">{String(st.step_number).padStart(2, "0")}</td>
                      <td className="text-[11px] text-muted">{st.phase_label}</td>
                      <td className="text-xs font-medium text-ink">{st.step_title}</td>
                      <td className="font-mono text-[11px]">{st.responsible_role}</td>
                      <td className="font-mono text-xs">{st.sla_days > 0 ? `${st.sla_days}H` : "–"}</td>
                      <td>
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
        </div>

        <div className="space-y-5">
          <div className="card">
            <h3 className="text-base font-bold text-ink mb-3">Riwayat Catatan Pemeriksa (Immutable)</h3>
            {initialNotes.length === 0 ? (
              <p className="text-xs text-muted">Belum ada catatan pemeriksaan untuk berkas ini.</p>
            ) : (
              <div className="space-y-3">
                {initialNotes.map((n) => (
                  <div key={n.id} className="p-3 rounded-smcard bg-surface-2 border border-[var(--line)]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-ink">{n.reviewer_name_snapshot}</span>
                      <span className="font-mono text-[10.5px] text-muted">{n.reviewer_nik_snapshot}</span>
                    </div>
                    <p className="text-xs text-ink-2 leading-relaxed">{n.note_text}</p>
                    <div className="text-[10.5px] text-muted mt-1.5 font-mono">
                      {tanggalWib(n.created_at, true)} · Putaran #{n.revision_round}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="text-base font-bold text-ink mb-3">Dokumen &amp; Versi (Zero-Deletion)</h3>
            {initialDocs.length === 0 ? (
              <p className="text-xs text-muted">Belum ada dokumen terlampir.</p>
            ) : (
              <div className="space-y-2.5">
                {initialDocs.map((d) => (
                  <div key={d.id} className="p-3 rounded-smcard bg-surface-2 border border-[var(--line)] text-xs">
                    <div className="font-semibold text-ink truncate">{d.original_filename}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <Chip
                        tone={d.control_stamp === "KADALUARSA" ? "na" : "good"}
                        label={`v${d.version_number} · ${d.control_stamp}`}
                      />
                      <span className="font-mono text-[11px] text-muted">
                        {formatBytes(d.original_size_bytes)}
                      </span>
                    </div>
                    {d.onedrive_web_url && (
                      <div className="mt-1.5 font-mono text-[11px] text-brand">
                        Arsip OneDrive: Terlampir (DEMO)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
