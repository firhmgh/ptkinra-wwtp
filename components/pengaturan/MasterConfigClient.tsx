"use client";

import React, { useState } from "react";
import { Save, CheckCircle2, AlertTriangle, ListChecks, Clock, FileText } from "lucide-react";
import { KinraTabs } from "@/components/kinra/KinraTabs";
import { Chip } from "@/components/kinra/Chip";
import type { RklStepMaster, LetterTemplate } from "@/lib/types";

interface Props {
  initialSteps: RklStepMaster[];
  initialTemplates: LetterTemplate[];
  canEdit: boolean;
}

const STAGE_OPTIONS = [
  "1. Pengajuan (Langkah 1–4)",
  "2. Verifikasi (Langkah 5–9)",
  "3. Perbaikan (Langkah 10–14)",
  "4. Persetujuan Ketua (Langkah 15–16)",
];

function getStageGroup(stepNumber: number): string {
  if (stepNumber <= 4) return STAGE_OPTIONS[0];
  if (stepNumber <= 9) return STAGE_OPTIONS[1];
  if (stepNumber <= 14) return STAGE_OPTIONS[2];
  return STAGE_OPTIONS[3];
}

export function MasterConfigClient({ initialSteps, initialTemplates, canEdit }: Props) {
  const [activeTab, setActiveTab] = useState<"tahapan" | "sla" | "template">("tahapan");
  const [steps, setSteps] = useState<RklStepMaster[]>(initialSteps);
  const [templates, setTemplates] = useState<LetterTemplate[]>(initialTemplates);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const saveStep = async (step: RklStepMaster) => {
    setSavingId(`step-${step.step_number}`);
    try {
      const res = await fetch("/api/master/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "step",
          step_number: step.step_number,
          step_title: step.step_title,
          phase_label: step.phase_label,
          sla_days: step.sla_days,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan perubahan langkah.");
      showToast(`Langkah #${step.step_number} berhasil diperbarui.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSavingId(null);
    }
  };

  const saveTemplate = async (tpl: LetterTemplate) => {
    setSavingId(`tpl-${tpl.id}`);
    try {
      const res = await fetch("/api/master/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "template",
          id: tpl.id,
          template_name: tpl.template_name,
          number_pattern: tpl.number_pattern,
          body_template: tpl.body_template,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan template surat.");
      showToast(`Template "${tpl.template_name}" berhasil diperbarui.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner status konfigurasi belum final */}
      <div className="card py-3.5 px-4 flex flex-wrap items-center justify-between gap-3 border-amber-300/60 bg-amber-50/50">
        <div className="flex items-start gap-2.5 text-xs text-ink-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-ink">Status Konfigurasi: Belum Final</strong> — Daftar langkah, target SLA,
            dan pola penomoran surat di bawah ini dapat dikonfigurasi sewaktu-waktu dan masih menunggu konfirmasi
            resmi dari Tim WWTP PT KINRA.
          </div>
        </div>
        <Chip tone="warn" label="Belum Final" />
      </div>

      {toast && (
        <div className="card py-2.5 px-4 text-xs font-semibold text-[var(--txt-good)] border-[var(--good)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <KinraTabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as "tahapan" | "sla" | "template")}
        items={[
          { id: "tahapan", label: "Master Tahapan & Langkah", icon: ListChecks, count: steps.length },
          { id: "sla", label: "Master SLA", icon: Clock, count: steps.filter((s) => s.sla_days > 0).length },
          { id: "template", label: "Master Template Surat", icon: FileText, count: templates.length },
        ]}
      />

      {/* TAB 1: Master Tahapan & Langkah */}
      {activeTab === "tahapan" && (
        <div className="card space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Master 4 Tahapan Utama &amp; Matriks Langkah RKL-RPL</h2>
            <p className="text-xs text-muted mt-0.5">
              Seluruh langkah dikelompokkan ke 4 tahapan utama: Pengajuan (1–4), Verifikasi (5–9), Perbaikan (10–14), dan Persetujuan Ketua (15–16).
            </p>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tahapan Utama</th>
                  <th>Nama Langkah</th>
                  <th>PIC Role</th>
                  <th>Status</th>
                  {canEdit && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {steps.map((s) => (
                  <tr key={s.step_number}>
                    <td className="font-mono text-xs font-bold text-brand">#{s.step_number}</td>
                    <td className="text-xs font-semibold text-ink whitespace-nowrap">
                      {getStageGroup(s.step_number)}
                    </td>
                    <td className="min-w-[280px]">
                      {canEdit ? (
                        <input
                          type="text"
                          value={s.step_title}
                          onChange={(e) =>
                            setSteps((prev) =>
                              prev.map((it) =>
                                it.step_number === s.step_number ? { ...it, step_title: e.target.value } : it
                              )
                            )
                          }
                          className="input text-xs py-1.5"
                        />
                      ) : (
                        <span className="text-xs text-ink">{s.step_title}</span>
                      )}
                    </td>
                    <td className="font-mono text-xs text-muted">{s.responsible_role}</td>
                    <td>
                      <Chip tone="warn" label="Belum Final" />
                    </td>
                    {canEdit && (
                      <td>
                        <button
                          type="button"
                          disabled={savingId === `step-${s.step_number}`}
                          onClick={() => saveStep(s)}
                          className="btn btn-primary btn-sm"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Simpan</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Master SLA */}
      {activeTab === "sla" && (
        <div className="card space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Master SLA Hari Kerja per Langkah</h2>
            <p className="text-xs text-muted mt-0.5">
              Mengatur acuan hari kerja (SLA) untuk pemantauan kepatuhan proses RKL-RPL. Isi 0 jika tidak memiliki batas SLA khusus.
            </p>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tahapan Utama</th>
                  <th>Langkah</th>
                  <th>Target SLA (Hari Kerja)</th>
                  <th>Status Acuan</th>
                  {canEdit && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {steps.map((s) => (
                  <tr key={s.step_number}>
                    <td className="font-mono text-xs font-bold text-brand">#{s.step_number}</td>
                    <td className="text-xs font-semibold text-ink whitespace-nowrap">
                      {getStageGroup(s.step_number)}
                    </td>
                    <td className="text-xs text-ink-2">{s.step_title}</td>
                    <td className="w-36">
                      {canEdit ? (
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={s.sla_days}
                          onChange={(e) =>
                            setSteps((prev) =>
                              prev.map((it) =>
                                it.step_number === s.step_number
                                  ? { ...it, sla_days: Math.max(0, Number(e.target.value) || 0) }
                                  : it
                              )
                            )
                          }
                          className="input text-xs py-1.5 font-mono"
                        />
                      ) : (
                        <span className="font-mono text-xs font-semibold">
                          {s.sla_days > 0 ? `${s.sla_days} hari kerja` : "–"}
                        </span>
                      )}
                    </td>
                    <td>
                      <Chip tone="warn" label="Belum Final" />
                    </td>
                    {canEdit && (
                      <td>
                        <button
                          type="button"
                          disabled={savingId === `step-${s.step_number}`}
                          onClick={() => saveStep(s)}
                          className="btn btn-primary btn-sm"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Simpan</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Master Template Surat */}
      {activeTab === "template" && (
        <div className="space-y-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-bold text-brand">{tpl.template_code}</div>
                  <h3 className="text-sm font-bold text-ink">{tpl.template_name}</h3>
                </div>
                <Chip label="Area Tanda Tangan Manual (PDF)" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="field-label">Nama Template Surat</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={tpl.template_name}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((t) => (t.id === tpl.id ? { ...t, template_name: e.target.value } : t))
                      )
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="field-label">Pola Penomoran Surat</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={tpl.number_pattern}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((t) => (t.id === tpl.id ? { ...t, number_pattern: e.target.value } : t))
                      )
                    }
                    className="input text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="field-label">
                  Narasi Isi Surat (Otomatis terisi variabel {"{{nomor_register}}"}, {"{{nama_tenant}}"}, {"{{tanggal}}"})
                </label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={tpl.body_template}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) => (t.id === tpl.id ? { ...t, body_template: e.target.value } : t))
                    )
                  }
                  className="input text-xs"
                />
              </div>

              {canEdit && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingId === `tpl-${tpl.id}`}
                    onClick={() => saveTemplate(tpl)}
                    className="btn btn-primary btn-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Template</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
