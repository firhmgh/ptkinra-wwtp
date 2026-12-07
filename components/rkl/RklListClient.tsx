"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Lock, Eye } from "lucide-react";
import type { SessionUser } from "@/lib/types";
import { tanggalWib } from "@/lib/format";
import { RKL_SIMPLE_STATUS, RKL_TABS, rklStatusMeta, formatBytes, RKL_MAX_BYTES } from "@/lib/rkl-ui";
import { Chip } from "@/components/kinra/Chip";
import { KinraToast } from "@/components/kinra/KinraToast";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";
import { KinraFilterBar, type FilterFieldConfig } from "@/components/kinra/KinraFilterBar";
import { uploadRklPdf } from "@/components/rkl/uploadRklPdf";

export interface RklListRow {
  id: string;
  register_number: string;
  tenant_id: string;
  tenant_name: string;
  tenant_code: string;
  project_title: string;
  status: string;
  revision_round: number;
  locked_by_user_id: string | null;
  locked_by_name: string | null;
  submitted_at: string;
  updated_at: string;
  sidang_date?: string | null;
  sidang_invitation_sent_at?: string | null;
}

interface Props {
  user: SessionUser;
  initialData: RklListRow[];
  initialTab?: string;
  canReview: boolean;
}

export function RklListClient({ user, initialData, initialTab = "semua", canReview }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<RklListRow[]>(initialData);
  const [tab, setTab] = useState<string>(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);
  useEffect(() => setRows(initialData), [initialData]);

  const [tenantFilter, setTenantFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [submissionType, setSubmissionType] = useState<"baru" | "perubahan" | "perpanjangan">("baru");
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const isTenant = user.role === "tenant";

  const tenantOptions = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => map.set(r.tenant_id, r.tenant_name));
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [rows]);

  const filterFields: FilterFieldConfig[] = [
    ...(!isTenant
      ? [{ key: "tenant", label: "Tenant", allLabel: "Semua Tenant", options: tenantOptions, value: tenantFilter, onChange: setTenantFilter }]
      : []),
    {
      key: "status",
      label: "Status",
      allLabel: "Semua Status",
      options: Object.entries(RKL_SIMPLE_STATUS).map(([value, m]) => ({ value, label: m.label })),
      value: statusFilter,
      onChange: setStatusFilter,
    },
  ];

  const activeFilterCount = [tenantFilter, statusFilter, tab !== "semua" ? tab : ""].filter(Boolean).length;

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (tab === "mine") {
        if (r.locked_by_user_id !== user.id || r.status === "disetujui") return false;
      } else if (tab in RKL_TABS && !RKL_TABS[tab as keyof typeof RKL_TABS](r.status)) return false;
      if (tenantFilter && r.tenant_id !== tenantFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      return true;
    });
  }, [rows, tab, user.id, tenantFilter, statusFilter]);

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
        router.push(`/rkl-rpl/${encodeURIComponent(json.data?.register_number || id)}`);
      } else {
        setToast(json.message || "Gagal mengambil berkas.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!file) {
      setFormError("Pilih berkas PDF dokumen RKL-RPL.");
      return;
    }
    setBusyId("new");
    try {
      const up = await uploadRklPdf(file);
      const res = await fetch("/api/rkl-rpl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_title: projectTitle,
          submission_type: submissionType,
          object_path: up.path,
          filename: up.filename,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.status) throw new Error(json.message || "Gagal mengirim pengajuan.");
      setRows((prev) => [json.data, ...prev]);
      setShowNewModal(false);
      setProjectTitle("");
      setFile(null);
      setToast(`Pengajuan ${json.data.register_number} berhasil dikirim dan menunggu pemeriksaan.`);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal mengirim pengajuan.");
    } finally {
      setBusyId(null);
    }
  };

  const columns: DataColumn<RklListRow>[] = [
    {
      key: "no",
      label: "No",
      sortable: false,
      exportValue: () => "",
      render: (_, i) => <span className="font-mono text-xs text-muted">{i + 1}</span>,
    },
    ...(!isTenant
      ? [
          {
            key: "tenant_name",
            label: "Tenant",
            render: (r: RklListRow) => (
              <div>
                <div className="font-semibold text-ink text-xs whitespace-nowrap">{r.tenant_name}</div>
                <div className="font-mono text-[11px] text-muted">{r.tenant_code}</div>
              </div>
            ),
          } as DataColumn<RklListRow>,
        ]
      : []),
    {
      key: "register_number",
      label: "No. Register",
      render: (r) => <span className="font-mono text-xs font-semibold text-brand whitespace-nowrap">{r.register_number}</span>,
    },
    {
      key: "project_title",
      label: "Judul Kegiatan",
      render: (r) => <div className="text-xs max-w-[260px] truncate">{r.project_title}</div>,
    },
    {
      key: "submitted_at",
      label: "Tgl Pengajuan",
      exportValue: (r) => tanggalWib(r.submitted_at, true),
      render: (r) => <span className="text-xs whitespace-nowrap">{tanggalWib(r.submitted_at, true)}</span>,
    },
    {
      key: "status",
      label: "Status",
      exportValue: (r) => rklStatusMeta(r.status, r).label,
      render: (r) => {
        const m = rklStatusMeta(r.status, r);
        return <Chip tone={m.tone} label={m.label} />;
      },
    },
    {
      key: "locked_by_name",
      label: "Reviewer",
      render: (r) =>
        r.locked_by_name ? (
          <span className="text-xs font-medium text-ink whitespace-nowrap">{r.locked_by_name}</span>
        ) : (
          <span className="text-xs text-muted italic">Belum diperiksa</span>
        ),
    },
    {
      key: "aksi",
      label: "Aksi",
      sortable: false,
      exportValue: () => "",
      render: (r) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {canReview && r.status === "menunggu_reviewer" && !r.locked_by_user_id && (
            <button type="button" disabled={busyId === r.id} onClick={() => handleClaim(r.id)} className="btn btn-primary btn-sm">
              <Lock className="w-3.5 h-3.5" />
              <span>{busyId === r.id ? "..." : "Periksa"}</span>
            </button>
          )}
          <Link href={`/rkl-rpl/${encodeURIComponent(r.register_number)}`} className="btn btn-secondary btn-sm">
            <Eye className="w-3.5 h-3.5" />
            <span>Detail</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <KinraToast message={toast} type="ok" onClose={() => setToast(null)} />

      {isTenant && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setShowNewModal(true)} className="btn btn-primary">
            <Plus className="w-4 h-4" />
            <span>Unggah Dokumen RKL-RPL</span>
          </button>
        </div>
      )}

      <KinraFilterBar
        fields={filterFields}
        activeCount={activeFilterCount}
        onReset={() => {
          setTab("semua");
          setTenantFilter("");
          setStatusFilter("");
        }}
      />

      <div className="card">
        <KinraDataTable
          title={isTenant ? "Pengajuan RKL-RPL Saya" : "Daftar Pengajuan RKL-RPL"}
          data={filteredRows}
          columns={columns}
          searchKeys={["register_number", "tenant_name", "project_title", "locked_by_name"]}
          searchPlaceholder="Cari nomor register, tenant, atau judul kegiatan..."
          exportFileName="daftar-rkl-rpl-kinra"
          emptyMessage={isTenant ? "Belum ada pengajuan. Klik “Unggah Dokumen RKL-RPL” untuk memulai." : "Tidak ada pengajuan pada daftar ini."}
          onRowClick={(r) => router.push(`/rkl-rpl/${encodeURIComponent(r.register_number)}`)}
        />
      </div>

      {showNewModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-lg bg-surface">
            <div className="eyebrow mb-1">Portal Tenant · Pengajuan Baru</div>
            <h3 className="text-lg font-bold text-ink mb-4">Unggah Dokumen RKL-RPL</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="field-label">Jenis Pengajuan</label>
                <select
                  value={submissionType}
                  onChange={(e) => setSubmissionType(e.target.value as "baru" | "perubahan" | "perpanjangan")}
                  className="input"
                >
                  <option value="baru">Baru</option>
                  <option value="perubahan">Perubahan</option>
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
                <label className="field-label">Dokumen RKL-RPL (PDF, maks. 50 MB) *</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFormError(null);
                    if (f && f.size > RKL_MAX_BYTES) setFormError("Ukuran berkas melebihi batas 50 MB.");
                    setFile(f);
                  }}
                  className="input"
                  required
                />
                {file && (
                  <p className="text-[11px] text-muted mt-1">
                    {file.name} · {formatBytes(file.size)}
                  </p>
                )}
              </div>
              {formError && <p className="text-xs font-semibold text-[var(--txt-bad)]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowNewModal(false)} className="btn btn-secondary" disabled={busyId === "new"}>
                  Batal
                </button>
                <button type="submit" disabled={busyId === "new"} className="btn btn-primary">
                  {busyId === "new" ? "Mengunggah..." : "Kirim Pengajuan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
