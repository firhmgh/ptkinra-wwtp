"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Lock, Eye, RotateCcw } from "lucide-react";
import type { RklStatus, RklSubmission, SessionUser, SlaStatus } from "@/lib/types";
import { RKL_STATUS_META, SLA_STATUS_META, tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

interface Props {
  user: SessionUser;
  initialData: RklSubmission[];
}

const FASE_OPTIONS = [
  { id: "1", label: "Fase 1 (Langkah 1–4): Registrasi", min: 1, max: 4 },
  { id: "2", label: "Fase 2 (Langkah 5–6): Keranjang Review", min: 5, max: 6 },
  { id: "3", label: "Fase 3 (Langkah 7–9): Verifikasi Adm.", min: 7, max: 9 },
  { id: "4", label: "Fase 4 (Langkah 10–14): Perbaikan Adm.", min: 10, max: 14 },
  { id: "5", label: "Fase 5 (Langkah 15–16): Persetujuan Ketua", min: 15, max: 16 },
  { id: "6", label: "Fase 6 (Langkah 17–25): Sidang & Direktur", min: 17, max: 25 },
  { id: "7", label: "Fase 7 (Langkah 26–28): Revisi Sidang", min: 26, max: 28 },
  { id: "8", label: "Fase 8 (Langkah 29–34): Keputusan & Arsip", min: 29, max: 34 },
];

export function RklListClient({ user, initialData }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<RklSubmission[]>(initialData);
  const [tab, setTab] = useState<string>("semua");
  const [tenantFilter, setTenantFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [faseFilter, setFaseFilter] = useState<string>("");
  const [reviewerFilter, setReviewerFilter] = useState<string>("");
  const [slaFilter, setSlaFilter] = useState<string>("");
  const [yearFilter, setYearFilter] = useState<string>("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [submissionType, setSubmissionType] = useState<"baru" | "perubahan" | "perpanjangan">("baru");
  const [filename, setFilename] = useState("Dokumen_RKL_RPL_v1.pdf");

  const tenantOptions = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => {
      if (r.tenant_id && r.tenant_name) map.set(r.tenant_id, r.tenant_name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows]);

  const reviewerOptions = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => {
      if (r.locked_by_user_id && r.locked_by_name) {
        map.set(r.locked_by_user_id, r.locked_by_name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      const y = new Date(r.submitted_at).getFullYear();
      if (!Number.isNaN(y)) set.add(String(y));
    });
    return Array.from(set).sort().reverse();
  }, [rows]);

  const counts = useMemo(() => {
    return {
      open: rows.filter((r) => r.status === "menunggu_reviewer").length,
      mine: rows.filter((r) => r.locked_by_user_id === user.id).length,
      ketua: rows.filter((r) => r.status === "menunggu_ketua_tim").length,
      direktur: rows.filter((r) => r.status === "menunggu_direktur").length,
      done: rows.filter((r) => ["disetujui", "selesai"].includes(r.status)).length,
    };
  }, [rows, user.id]);

  const hasActiveFilters = Boolean(
    tenantFilter || statusFilter || faseFilter || reviewerFilter || slaFilter || yearFilter || tab !== "semua"
  );

  const resetFilters = () => {
    setTab("semua");
    setTenantFilter("");
    setStatusFilter("");
    setFaseFilter("");
    setReviewerFilter("");
    setSlaFilter("");
    setYearFilter("");
  };

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (tab === "open" && r.status !== "menunggu_reviewer") return false;
      if (tab === "mine" && r.locked_by_user_id !== user.id) return false;
      if (tab === "ketua" && r.status !== "menunggu_ketua_tim") return false;
      if (tab === "direktur" && r.status !== "menunggu_direktur") return false;
      if (tab === "done" && !["disetujui", "selesai"].includes(r.status)) return false;

      if (tenantFilter && r.tenant_id !== tenantFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (slaFilter && r.sla_status !== slaFilter) return false;
      if (reviewerFilter === "__unclaimed__" && r.locked_by_user_id !== null) return false;
      if (reviewerFilter && reviewerFilter !== "__unclaimed__" && r.locked_by_user_id !== reviewerFilter) {
        return false;
      }
      if (faseFilter) {
        const f = FASE_OPTIONS.find((x) => x.id === faseFilter);
        if (f && (r.current_step_number < f.min || r.current_step_number > f.max)) return false;
      }
      if (yearFilter) {
        const y = String(new Date(r.submitted_at).getFullYear());
        if (y !== yearFilter) return false;
      }
      return true;
    });
  }, [rows, tab, user.id, tenantFilter, statusFilter, faseFilter, reviewerFilter, slaFilter, yearFilter]);

  const handleClaim = async (id: string) => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/rkl-rpl/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim" }),
      });
      const json = await res.json();
      if (res.ok && json.status) {
        setRows((prev) => prev.map((r) => (r.id === id ? json.data : r)));
        setToast("Berkas berhasil diklaim & dikunci (Atomic Claim & Lock).");
        router.refresh();
      } else {
        setToast(json.message || "Gagal mengklaim berkas.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("new");
    try {
      const res = await fetch("/api/rkl-rpl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_title: projectTitle,
          submission_type: submissionType,
          filename,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status) {
        setRows((prev) => [json.data, ...prev]);
        setShowNewModal(false);
        setProjectTitle("");
        setToast(`Pengajuan ${json.data.register_number} berhasil teregistrasi dan masuk Keranjang Review.`);
        router.refresh();
      } else {
        setToast(json.message || "Gagal mengajukan RKL-RPL.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const columns: DataColumn<RklSubmission>[] = [
    {
      key: "no",
      label: "No",
      sortable: false,
      exportValue: () => "",
      render: (_, i) => <span className="font-mono text-xs text-muted">{i + 1}</span>,
    },
    {
      key: "tenant_name",
      label: "Identitas Tenant",
      render: (r) => (
        <div>
          <div className="font-semibold text-ink text-xs whitespace-nowrap">{r.tenant_name}</div>
          <div className="font-mono text-[11px] text-muted">{r.tenant_code}</div>
        </div>
      ),
    },
    {
      key: "register_number",
      label: "No. Register",
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-brand whitespace-nowrap">
          {r.register_number}
        </span>
      ),
    },
    {
      key: "project_title",
      label: "Judul Kegiatan",
      render: (r) => <div className="text-xs max-w-[260px] truncate">{r.project_title}</div>,
    },
    {
      key: "submitted_at",
      label: "Tgl Pengajuan",
      render: (r) => <span className="text-xs whitespace-nowrap">{tanggalWib(r.submitted_at)}</span>,
    },
    {
      key: "current_step_number",
      label: "Tahapan",
      numeric: true,
      render: (r) => (
        <span className="font-mono text-xs whitespace-nowrap">
          Langkah {r.current_step_number}/34
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => {
        const meta = RKL_STATUS_META[r.status];
        return <Chip tone={meta.tone} label={meta.label} />;
      },
    },
    {
      key: "locked_by_name",
      label: "Reviewer",
      render: (r) =>
        r.locked_by_name ? (
          <div className="text-xs whitespace-nowrap">
            <div className="font-medium text-ink">{r.locked_by_name}</div>
            <div className="font-mono text-[10.5px] text-muted">{r.locked_by_nik}</div>
          </div>
        ) : (
          <span className="text-xs text-muted italic">Belum diklaim</span>
        ),
    },
    {
      key: "sla_status",
      label: "Batas SLA",
      render: (r) => {
        const meta = SLA_STATUS_META[r.sla_status];
        return <Chip tone={meta.tone} label={r.sla_label || meta.label} />;
      },
    },
    {
      key: "progress_percent",
      label: "Progres",
      numeric: true,
      render: (r) => <span className="font-mono text-xs font-semibold">{r.progress_percent}%</span>,
    },
    {
      key: "aksi",
      label: "Aksi",
      sortable: false,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {user.is_rkl_reviewer && r.status === "menunggu_reviewer" && !r.locked_by_user_id && (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => handleClaim(r.id)}
              className="btn btn-primary btn-sm"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{busyId === r.id ? "..." : "Klaim"}</span>
            </button>
          )}
          <Link href={`/rkl-rpl/${r.id}`} className="btn btn-secondary btn-sm">
            <Eye className="w-3.5 h-3.5" />
            <span>Detail</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {toast && (
        <div className="card py-3 px-4 border-brand text-xs font-semibold text-ink flex justify-between items-center">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-muted hover:text-ink">
            Tutup
          </button>
        </div>
      )}

      {/* Baris Tab Horizontal + Tombol Ajukan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg" role="tablist">
          {[
            { id: "semua", label: "Semua", count: rows.length },
            { id: "open", label: "Keranjang OPEN", count: counts.open },
            { id: "mine", label: "Tugas Saya", count: counts.mine },
            { id: "ketua", label: "Menunggu Ketua", count: counts.ketua },
            { id: "direktur", label: "Menunggu Direktur", count: counts.direktur },
            { id: "done", label: "Disetujui / Selesai", count: counts.done },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              <span>{t.label}</span>
              <span className="font-mono text-[11px] opacity-80">({t.count})</span>
            </button>
          ))}
        </div>

        {user.role === "tenant" && (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Ajukan RKL-RPL Baru</span>
          </button>
        )}
      </div>

      {/* Baris Filter Kombinasi Horizontal */}
      <div className="card py-3.5 px-4">
        <div className="flex flex-wrap items-end gap-2.5">
          {user.role !== "tenant" && (
            <div className="min-w-[170px] flex-1">
              <label className="field-label text-[10px] mb-1">Tenant</label>
              <select
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                className="input min-h-[36px] text-xs py-1.5"
              >
                <option value="">Semua Tenant</option>
                {tenantOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="min-w-[155px] flex-1">
            <label className="field-label text-[10px] mb-1">Status Proses</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input min-h-[36px] text-xs py-1.5"
            >
              <option value="">Semua Status</option>
              {(Object.keys(RKL_STATUS_META) as RklStatus[]).map((k) => (
                <option key={k} value={k}>
                  {RKL_STATUS_META[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px] flex-1">
            <label className="field-label text-[10px] mb-1">Tahapan (34 Langkah)</label>
            <select
              value={faseFilter}
              onChange={(e) => setFaseFilter(e.target.value)}
              className="input min-h-[36px] text-xs py-1.5"
            >
              <option value="">Semua Fase (1–34)</option>
              {FASE_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[155px] flex-1">
            <label className="field-label text-[10px] mb-1">Reviewer</label>
            <select
              value={reviewerFilter}
              onChange={(e) => setReviewerFilter(e.target.value)}
              className="input min-h-[36px] text-xs py-1.5"
            >
              <option value="">Semua Reviewer</option>
              <option value="__unclaimed__">Belum Diklaim (OPEN)</option>
              {reviewerOptions.map((rev) => (
                <option key={rev.id} value={rev.id}>
                  {rev.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[135px]">
            <label className="field-label text-[10px] mb-1">Status SLA</label>
            <select
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
              className="input min-h-[36px] text-xs py-1.5"
            >
              <option value="">Semua SLA</option>
              {(Object.keys(SLA_STATUS_META) as SlaStatus[]).map((k) => (
                <option key={k} value={k}>
                  {SLA_STATUS_META[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[100px]">
            <label className="field-label text-[10px] mb-1">Tahun</label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="input min-h-[36px] text-xs py-1.5"
            >
              <option value="">Semua</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={resetFilters}
            className="btn btn-secondary btn-sm disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        </div>
      </div>

      {/* Tabel Utama Full-Width */}
      <div className="card">
        <KinraDataTable
          title="Daftar Pengajuan RKL-RPL Rinci PT KINRA"
          data={filteredRows}
          columns={columns}
          searchKeys={["register_number", "tenant_name", "project_title", "locked_by_name"]}
          searchPlaceholder="Cari nomor register, tenant, judul kegiatan, atau reviewer..."
          exportFileName="daftar-rkl-rpl-kinra"
          onRowClick={(r) => router.push(`/rkl-rpl/${r.id}`)}
        />
      </div>

      {showNewModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-lg bg-surface">
            <div className="eyebrow mb-1">Portal Tenant · Pengajuan Baru</div>
            <h3 className="text-lg font-bold text-ink mb-4">Ajukan Permohonan RKL-RPL Rinci</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="field-label">Jenis Pengajuan</label>
                <select
                  value={submissionType}
                  onChange={(e) =>
                    setSubmissionType(e.target.value as "baru" | "perubahan" | "perpanjangan")
                  }
                  className="input"
                >
                  <option value="baru">Baru</option>
                  <option value="perubahan">Perubahan / Ekspansi</option>
                  <option value="perpanjangan">Perpanjangan</option>
                </select>
              </div>
              <div>
                <label className="field-label">Judul Kegiatan / Rencana Usaha *</label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Contoh: Pembangunan Unit Pengolahan Limbah Tahap II"
                  className="input"
                  required
                  minLength={8}
                />
              </div>
              <div>
                <label className="field-label">Nama Berkas Dokumen Utama (PDF)</label>
                <input
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  className="input"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="btn btn-secondary"
                >
                  Batal
                </button>
                <button type="submit" disabled={busyId === "new"} className="btn btn-primary">
                  {busyId === "new" ? "Mengirim..." : "Kirim Pengajuan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
