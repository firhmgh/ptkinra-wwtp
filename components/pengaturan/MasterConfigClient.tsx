"use client";

import React, { useState } from "react";
import {
  Save,
  CheckCircle2,
  ListChecks,
  Clock,
  FileText,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  X,
  Printer,
} from "lucide-react";
import { KinraTabs } from "@/components/kinra/KinraTabs";
import type { RklStepMaster, LetterTemplate } from "@/lib/types";

interface Props {
  initialSteps: RklStepMaster[];
  initialTemplates: LetterTemplate[];
  canEdit: boolean;
}

const STAGE_GROUPS = [
  "1. Pengajuan",
  "2. Verifikasi",
  "3. Perbaikan",
  "4. Persetujuan Ketua",
];

const ROLE_LABELS_SIMPLE: Record<string, string> = {
  tenant: "Tenant / Perusahaan",
  system: "Otomatis Sistem",
  reviewer: "Tim Pemeriksa",
  kasubag_ipal: "Kasubag IPAL / WWTP",
  ketua_tim: "Ketua Tim Pemeriksa",
};

function getStageGroup(stepNumber: number, phaseLabel?: string): string {
  if (phaseLabel && STAGE_GROUPS.includes(phaseLabel)) return phaseLabel;
  if (stepNumber <= 4) return STAGE_GROUPS[0];
  if (stepNumber <= 9) return STAGE_GROUPS[1];
  if (stepNumber <= 14) return STAGE_GROUPS[2];
  return STAGE_GROUPS[3];
}

interface TemplateFormState {
  id: string;
  namaDokumen: string;
  nomorSurat: string;
  tanggalSurat: string;
  tujuanSurat: string;
  perihal: string;
  isiNarasi: string;
  penutup: string;
  namaPenandatangan: string;
  jabatanPenandatangan: string;
  butuhTtdManual: boolean;
}

function toTemplateForm(t: LetterTemplate): TemplateFormState {
  const isKetua = t.default_signatory_role === "ketua_tim";
  return {
    id: t.id,
    namaDokumen: t.template_name,
    nomorSurat: t.number_pattern,
    tanggalSurat: new Date().toISOString().slice(0, 10),
    tujuanSurat: "Pimpinan Perusahaan / Tenant Kawasan Industri Sei Mangkei",
    perihal: t.template_name,
    isiNarasi: t.body_template,
    penutup: t.footer_confidentiality_text,
    namaPenandatangan: isKetua ? "Tahan Franciskus Sianturi" : "Nanda Pratama",
    jabatanPenandatangan: isKetua
      ? "Ketua Tim Pemeriksa RKL-RPL"
      : "Kepala Sub Bagian IPAL / WWTP",
    butuhTtdManual: true,
  };
}

export function MasterConfigClient({ initialSteps, initialTemplates, canEdit }: Props) {
  const [activeTab, setActiveTab] = useState<"tahapan" | "waktu" | "surat">("tahapan");
  const [steps, setSteps] = useState<RklStepMaster[]>(initialSteps);
  const [editingStepNum, setEditingStepNum] = useState<number | null>(null);
  const [stepDraft, setStepDraft] = useState<{
    step_title: string;
    phase_label: string;
    responsible_role: string;
    sla_days: number;
  } | null>(null);

  const [showAddStep, setShowAddStep] = useState(false);
  const [newStep, setNewStep] = useState({
    phase_label: STAGE_GROUPS[1],
    step_title: "",
    responsible_role: "reviewer",
    sla_days: 5,
  });

  const [templateForms, setTemplateForms] = useState<TemplateFormState[]>(() =>
    initialTemplates.map(toTemplateForm)
  );
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplDraft, setTplDraft] = useState<TemplateFormState | null>(null);
  const [previewTpl, setPreviewTpl] = useState<TemplateFormState | null>(null);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // --- TAB 1 & 2: Tahapan & Target Waktu ---
  const startEditStep = (s: RklStepMaster) => {
    setEditingStepNum(s.step_number);
    setStepDraft({
      step_title: s.step_title,
      phase_label: getStageGroup(s.step_number, s.phase_label),
      responsible_role: s.responsible_role,
      sla_days: s.sla_days,
    });
  };

  const cancelEditStep = () => {
    setEditingStepNum(null);
    setStepDraft(null);
  };

  const saveEditStep = async (stepNumber: number) => {
    if (!stepDraft || !stepDraft.step_title.trim()) return;
    if (!window.confirm("Simpan perubahan pada tahapan pemeriksaan ini?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/master/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "step",
          step_number: stepNumber,
          step_title: stepDraft.step_title.trim(),
          phase_label: stepDraft.phase_label,
          responsible_role: stepDraft.responsible_role,
          sla_days: stepDraft.sla_days,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan perubahan tahapan.");
      setSteps((prev) =>
        prev.map((s) =>
          s.step_number === stepNumber
            ? {
                ...s,
                step_title: stepDraft.step_title.trim(),
                phase_label: stepDraft.phase_label,
                responsible_role: stepDraft.responsible_role,
                sla_days: stepDraft.sla_days,
              }
            : s
        )
      );
      cancelEditStep();
      showToast("Perubahan tahapan pemeriksaan berhasil disimpan.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStep.step_title.trim()) return;
    if (!window.confirm("Tambahkan tahapan pemeriksaan baru ke dalam alur RKL-RPL?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/master/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "step", ...newStep }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah tahapan.");
      setSteps((prev) => [...prev, json.data]);
      setNewStep({ phase_label: STAGE_GROUPS[1], step_title: "", responsible_role: "reviewer", sla_days: 5 });
      setShowAddStep(false);
      showToast("Tahapan pemeriksaan baru berhasil ditambahkan.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteStep = async (stepNumber: number) => {
    if (!window.confirm(`Hapus tahapan urutan ke-${stepNumber}? Urutan tahapan lainnya akan disesuaikan otomatis.`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/master/config", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "step", step_number: stepNumber }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus tahapan.");
      setSteps(json.data);
      showToast("Tahapan pemeriksaan berhasil dihapus.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  const handleMoveStep = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    const orderedStepNumbers = next.map((s) => s.step_number);
    setBusy(true);
    try {
      const res = await fetch("/api/master/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "reorder_steps", orderedStepNumbers }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error("Gagal mengubah urutan tahapan.");
      setSteps(json.data);
      showToast("Urutan tahapan berhasil diperbarui.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  // --- TAB 3: Kelola Format Surat ---
  const startEditTemplate = (tpl: TemplateFormState) => {
    setEditingTplId(tpl.id);
    setTplDraft({ ...tpl });
  };

  const cancelEditTemplate = () => {
    setEditingTplId(null);
    setTplDraft(null);
  };

  const saveEditTemplate = async () => {
    if (!tplDraft) return;
    if (!window.confirm(`Simpan perubahan format "${tplDraft.namaDokumen}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/master/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "template",
          id: tplDraft.id,
          template_name: tplDraft.namaDokumen.trim(),
          number_pattern: tplDraft.nomorSurat.trim(),
          body_template: tplDraft.isiNarasi,
          footer_confidentiality_text: tplDraft.penutup,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan format surat.");
      setTemplateForms((prev) =>
        prev.map((t) => (t.id === tplDraft.id ? { ...tplDraft } : t))
      );
      cancelEditTemplate();
      showToast(`Format "${tplDraft.namaDokumen}" berhasil disimpan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="card py-2.5 px-4 text-xs font-semibold text-[var(--txt-good)] border-[var(--good)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <KinraTabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as "tahapan" | "waktu" | "surat")}
        items={[
          { id: "tahapan", label: "Pengaturan Tahapan Pemeriksaan", icon: ListChecks, count: steps.length },
          { id: "waktu", label: "Target Waktu Pemeriksaan", icon: Clock, count: steps.filter((s) => s.sla_days > 0).length },
          { id: "surat", label: "Kelola Format Surat", icon: FileText, count: templateForms.length },
        ]}
      />

      {/* TAB 1: Pengaturan Tahapan Pemeriksaan */}
      {activeTab === "tahapan" && (
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">Daftar Tahapan Pemeriksaan RKL-RPL</h2>
              <p className="text-xs text-muted mt-0.5">
                Kelola urutan, nama kegiatan, dan penanggung jawab pada empat tahapan utama: Pengajuan, Verifikasi, Perbaikan, dan Persetujuan Ketua.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowAddStep((v) => !v)}
                className="btn btn-primary btn-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddStep ? "Tutup Formulir" : "Tambah Tahapan"}</span>
              </button>
            )}
          </div>

          {showAddStep && canEdit && (
            <form
              onSubmit={handleAddStep}
              className="p-4 rounded-smcard bg-surface-2 border border-[var(--line)] space-y-3"
            >
              <div className="text-xs font-bold text-ink">Tambah Tahapan Pemeriksaan Baru</div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="field-label">Kelompok Tahapan</label>
                  <select
                    value={newStep.phase_label}
                    onChange={(e) => setNewStep((p) => ({ ...p, phase_label: e.target.value }))}
                    className="input text-xs"
                  >
                    {STAGE_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="field-label">Nama Kegiatan / Tahapan</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Pemeriksaan kelengkapan dokumen lampiran"
                    value={newStep.step_title}
                    onChange={(e) => setNewStep((p) => ({ ...p, step_title: e.target.value }))}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="field-label">Penanggung Jawab</label>
                  <select
                    value={newStep.responsible_role}
                    onChange={(e) => setNewStep((p) => ({ ...p, responsible_role: e.target.value }))}
                    className="input text-xs"
                  >
                    {Object.entries(ROLE_LABELS_SIMPLE).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddStep(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Batal
                </button>
                <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Tahapan</span>
                </button>
              </div>
            </form>
          )}

          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Tahapan Utama</th>
                  <th>Nama Kegiatan</th>
                  <th>Penanggung Jawab</th>
                  {canEdit && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {steps.map((s, idx) => {
                  const isEditing = editingStepNum === s.step_number && stepDraft !== null;
                  return (
                    <tr key={s.step_number}>
                      <td className="font-mono text-xs font-bold text-brand whitespace-nowrap">
                        {s.step_number}
                      </td>
                      <td className="text-xs font-semibold text-ink whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={stepDraft.phase_label}
                            onChange={(e) => setStepDraft({ ...stepDraft, phase_label: e.target.value })}
                            className="input text-xs py-1"
                          >
                            {STAGE_GROUPS.map((g) => (
                              <option key={g} value={g}>{g}</option>
                            ))}
                          </select>
                        ) : (
                          getStageGroup(s.step_number, s.phase_label)
                        )}
                      </td>
                      <td className="min-w-[260px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={stepDraft.step_title}
                            onChange={(e) => setStepDraft({ ...stepDraft, step_title: e.target.value })}
                            className="input text-xs py-1"
                          />
                        ) : (
                          <span className="text-xs text-ink">{s.step_title}</span>
                        )}
                      </td>
                      <td className="text-xs text-muted whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={stepDraft.responsible_role}
                            onChange={(e) => setStepDraft({ ...stepDraft, responsible_role: e.target.value })}
                            className="input text-xs py-1"
                          >
                            {Object.entries(ROLE_LABELS_SIMPLE).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                        ) : (
                          ROLE_LABELS_SIMPLE[s.responsible_role] || s.responsible_role
                        )}
                      </td>
                      {canEdit && (
                        <td className="whitespace-nowrap">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => saveEditStep(s.step_number)}
                                className="btn btn-primary btn-sm"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditStep}
                                className="btn btn-secondary btn-sm"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy || idx === 0}
                                onClick={() => handleMoveStep(idx, -1)}
                                title="Naikkan urutan"
                                className="icon-btn"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === steps.length - 1}
                                onClick={() => handleMoveStep(idx, 1)}
                                title="Turunkan urutan"
                                className="icon-btn"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditStep(s)}
                                className="btn btn-secondary btn-sm"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteStep(s.step_number)}
                                title="Hapus tahapan"
                                className="icon-btn text-bad"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Target Waktu Pemeriksaan */}
      {activeTab === "waktu" && (
        <div className="card space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Target Waktu Pemeriksaan (Hari Kerja)</h2>
            <p className="text-xs text-muted mt-0.5">
              Tetapkan batas waktu penyelesaian setiap tahapan pemeriksaan agar pemantauan ketepatan waktu berjalan akurat.
            </p>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Tahapan Utama</th>
                  <th>Kegiatan Pemeriksaan</th>
                  <th>Target Waktu</th>
                  {canEdit && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {steps.map((s) => {
                  const isEditing = editingStepNum === s.step_number && stepDraft !== null;
                  return (
                    <tr key={s.step_number}>
                      <td className="font-mono text-xs font-bold text-brand">{s.step_number}</td>
                      <td className="text-xs font-semibold text-ink whitespace-nowrap">
                        {getStageGroup(s.step_number, s.phase_label)}
                      </td>
                      <td className="text-xs text-ink-2">{s.step_title}</td>
                      <td className="w-44">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={180}
                              value={stepDraft.sla_days}
                              onChange={(e) =>
                                setStepDraft({
                                  ...stepDraft,
                                  sla_days: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="input text-xs py-1 w-20 font-mono"
                            />
                            <span className="text-xs text-muted">hari kerja</span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs font-semibold text-ink">
                            {s.sla_days > 0 ? `${s.sla_days} hari kerja` : "Tanpa batas khusus"}
                          </span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="whitespace-nowrap">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => saveEditStep(s.step_number)}
                                className="btn btn-primary btn-sm"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditStep}
                                className="btn btn-secondary btn-sm"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditStep(s)}
                              className="btn btn-secondary btn-sm"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Kelola Format Surat */}
      {activeTab === "surat" && (
        <div className="space-y-4">
          <div className="card py-3.5 px-4 text-xs text-ink-2">
            Data pengajuan (nama perusahaan, nomor register, tanggal, dan catatan pemeriksaan) akan terisi otomatis dari formulir RKL-RPL saat surat diterbitkan. Anda dapat mengubah redaksi surat dan melihat pratinjau ukuran A4 sebelum menyimpan.
          </div>

          {templateForms.map((tpl) => {
            const isEditing = editingTplId === tpl.id && tplDraft !== null;
            const current = isEditing ? tplDraft : tpl;

            return (
              <div key={tpl.id} className="card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{current.namaDokumen}</h3>
                    <p className="text-xs text-muted mt-0.5">
                      Format Nomor: <span className="font-mono text-ink-2">{current.nomorSurat}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTpl(current)}
                      className="btn btn-secondary btn-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Pratinjau A4</span>
                    </button>
                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditTemplate(tpl)}
                        className="btn btn-primary btn-sm"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="field-label">Nama Dokumen / Surat</label>
                        <input
                          type="text"
                          value={tplDraft.namaDokumen}
                          onChange={(e) => setTplDraft({ ...tplDraft, namaDokumen: e.target.value })}
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="field-label">Format Nomor Surat</label>
                        <input
                          type="text"
                          value={tplDraft.nomorSurat}
                          onChange={(e) => setTplDraft({ ...tplDraft, nomorSurat: e.target.value })}
                          className="input text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="field-label">Tanggal Surat (Contoh Bawaan)</label>
                        <input
                          type="date"
                          value={tplDraft.tanggalSurat}
                          onChange={(e) => setTplDraft({ ...tplDraft, tanggalSurat: e.target.value })}
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="field-label">Tujuan Surat</label>
                        <input
                          type="text"
                          value={tplDraft.tujuanSurat}
                          onChange={(e) => setTplDraft({ ...tplDraft, tujuanSurat: e.target.value })}
                          className="input text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label">Perihal</label>
                      <input
                        type="text"
                        value={tplDraft.perihal}
                        onChange={(e) => setTplDraft({ ...tplDraft, perihal: e.target.value })}
                        className="input text-xs"
                      />
                    </div>

                    <div>
                      <label className="field-label">Isi Narasi Surat</label>
                      <textarea
                        rows={5}
                        value={tplDraft.isiNarasi}
                        onChange={(e) => setTplDraft({ ...tplDraft, isiNarasi: e.target.value })}
                        className="input text-xs"
                      />
                    </div>

                    <div>
                      <label className="field-label">Kalimat Penutup</label>
                      <textarea
                        rows={2}
                        value={tplDraft.penutup}
                        onChange={(e) => setTplDraft({ ...tplDraft, penutup: e.target.value })}
                        className="input text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="field-label">Nama Penandatangan</label>
                        <input
                          type="text"
                          value={tplDraft.namaPenandatangan}
                          onChange={(e) => setTplDraft({ ...tplDraft, namaPenandatangan: e.target.value })}
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="field-label">Jabatan Penandatangan</label>
                        <input
                          type="text"
                          value={tplDraft.jabatanPenandatangan}
                          onChange={(e) => setTplDraft({ ...tplDraft, jabatanPenandatangan: e.target.value })}
                          className="input text-xs"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tplDraft.butuhTtdManual}
                        onChange={(e) => setTplDraft({ ...tplDraft, butuhTtdManual: e.target.checked })}
                      />
                      <span>Sertakan area tanda tangan manual pada dokumen cetak / PDF</span>
                    </label>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]">
                      <button
                        type="button"
                        onClick={cancelEditTemplate}
                        className="btn btn-secondary btn-sm"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={saveEditTemplate}
                        className="btn btn-primary btn-sm"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Simpan Perubahan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Pratinjau Dokumen Ukuran A4 */}
      {previewTpl && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between no-print">
              <div className="font-bold text-sm text-ink">
                Pratinjau Format A4 — {previewTpl.namaDokumen}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                  <Printer className="w-4 h-4" />
                  <span>Cetak / PDF</span>
                </button>
                <button type="button" onClick={() => setPreviewTpl(null)} className="icon-btn">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 bg-[var(--page)]">
              <article className="paper">
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008187] mb-6">
                  <div>
                    <div className="text-base font-bold text-[#0f2629]">PT KAWASAN INDUSTRI NUSANTARA</div>
                    <div className="text-xs font-semibold text-[#008187]">
                      KEK SEI MANGKEI · PENGELOLAAN LINGKUNGAN &amp; WWTP
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/kinra-logo.png" alt="PT KINRA" className="w-32 h-auto" />
                </div>

                <div className="space-y-1 text-xs text-[#0f2629] mb-5">
                  <div><strong>Nomor:</strong> {previewTpl.nomorSurat}</div>
                  <div><strong>Tanggal:</strong> {previewTpl.tanggalSurat}</div>
                  <div><strong>Kepada Yth.:</strong> {previewTpl.tujuanSurat}</div>
                  <div><strong>Perihal:</strong> {previewTpl.perihal}</div>
                </div>

                <div className="text-xs text-[#0f2629] leading-relaxed whitespace-pre-line mb-5">
                  {previewTpl.isiNarasi}
                </div>

                <div className="text-xs text-[#0f2629] leading-relaxed mb-10">
                  {previewTpl.penutup}
                </div>

                {previewTpl.butuhTtdManual && (
                  <div className="flex justify-end">
                    <div className="text-center text-xs text-[#0f2629] w-64">
                      <div>Hormat kami,</div>
                      <div className="font-semibold mt-0.5">{previewTpl.jabatanPenandatangan}</div>
                      <div className="h-20" />
                      <div className="font-bold underline">{previewTpl.namaPenandatangan}</div>
                    </div>
                  </div>
                )}
              </article>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
