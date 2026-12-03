"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Lock, Eye, Activity } from "lucide-react";
import type { RklSubmission, SessionUser } from "@/lib/types";
import { RKL_STATUS_META, SLA_STATUS_META, tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

interface Props {
  user: SessionUser;
  initialData: RklSubmission[];
}

export function RklListClient({ user, initialData }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<RklSubmission[]>(initialData);
  const [tab, setTab] = useState<string>("semua");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [submissionType, setSubmissionType] = useState<"baru" | "perubahan" | "perpanjangan">("baru");
  const [filename, setFilename] = useState("Dokumen_RKL_RPL_v1.pdf");

  const counts = useMemo(() => {
    return {
      open: rows.filter((r) => r.status === "menunggu_reviewer").length,
      mine: rows.filter((r) => r.locked_by_user_id === user.id).length,
      ketua: rows.filter((r) => r.status === "menunggu_ketua_tim").length,
      direktur: rows.filter((r) => r.status === "menunggu_direktur").length,
      done: rows.filter((r) => ["disetujui", "selesai"].includes(r.status)).length,
    };
  }, [rows, user.id]);

  const filteredRows = useMemo(() => {
    if (tab === "open") return rows.filter((r) => r.status === "menunggu_reviewer");
    if (tab === "mine") return rows.filter((r) => r.locked_by_user_id === user.id);
    if (tab === "ketua") return rows.filter((r) => r.status === "menunggu_ketua_tim");
    if (tab === "direktur") return rows.filter((r) => r.status === "menunggu_direktur");
    if (tab === "done") return rows.filter((r) => ["disetujui", "selesai"].includes(r.status));
    return rows;
  }, [rows, tab, user.id]);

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
      exportValue: (_, ) => "",
      render: (_, i) => <span className="font-mono text-xs text-muted">{i + 1}</span>,
    },
    {
      key: "tenant_name",
      label: "Identitas Tenant",
      render: (r) => (
        <div>
          <div className="font-semibold text-ink text-xs">{r.tenant_name}</div>
          <div className="font-mono text-[11px] text-muted">{r.tenant_code}</div>
        </div>
      ),
    },
    {
      key: "register_number",
      label: "No. Register",
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-brand">{r.register_number}</span>
      ),
    },
    {
      key: "project_title",
      label: "Judul Kegiatan",
      render: (r) => <div className="text-xs max-w-[240px]">{r.project_title}</div>,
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
        <span className="font-mono text-xs">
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
          <div className="text-xs">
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
          <Link href={`/monitoring?id=${r.id}`} className="icon-btn" title="Tracking 34 Langkah">
            <Activity className="w-3.5 h-3.5" />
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
                  onChange={(e) => setSubmissionType(e.target.value as "baru" | "perubahan" | "perpanjangan")}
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
