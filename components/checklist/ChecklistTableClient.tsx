"use client";

import React, { useMemo, useState } from "react";
import { Printer, X } from "lucide-react";
import type { AuditChecklist } from "@/lib/types";
import { tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";
import { KinraFilterBar, type FilterFieldConfig } from "@/components/kinra/KinraFilterBar";

export function ChecklistTableClient({ checklists }: { checklists: AuditChecklist[] }) {
  const [printItem, setPrintItem] = useState<AuditChecklist | null>(null);
  const [facilityFilter, setFacilityFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");

  const filtered = useMemo(() => {
    return checklists.filter((c) => {
      if (facilityFilter && c.facility_type !== facilityFilter) return false;
      if (resultFilter && c.overall_status !== resultFilter) return false;
      return true;
    });
  }, [checklists, facilityFilter, resultFilter]);

  const filterFields: FilterFieldConfig[] = [
    {
      key: "facility",
      label: "Fasilitas",
      allLabel: "Semua Fasilitas",
      options: [
        { value: "wwtp", label: "WWTP / IPAL" },
        { value: "wtp", label: "WTP / Air Bersih" },
        { value: "genset", label: "Pemanasan Genset" },
      ],
      value: facilityFilter,
      onChange: setFacilityFilter,
    },
    {
      key: "result",
      label: "Hasil Pemeriksaan",
      allLabel: "Semua Hasil",
      options: [
        { value: "normal", label: "Normal" },
        { value: "perlu_tindakan", label: "Perlu Tindakan" },
        { value: "kritis", label: "Kritis" },
      ],
      value: resultFilter,
      onChange: setResultFilter,
    },
  ];

  const columns: DataColumn<AuditChecklist>[] = [
    {
      key: "checklist_code",
      label: "Kode Ceklis",
      render: (c) => <span className="font-mono text-xs font-semibold text-brand">{c.checklist_code}</span>,
    },
    {
      key: "facility_type",
      label: "Fasilitas",
      render: (c) => <span className="uppercase font-mono text-xs">{c.facility_type} ({c.frequency})</span>,
    },
    {
      key: "inspection_date",
      label: "Tanggal & Shift",
      render: (c) => <span className="text-xs whitespace-nowrap">{tanggalWib(c.inspection_date)} · {c.shift_or_slot}</span>,
    },
    {
      key: "recorded_by_name",
      label: "Petugas",
      render: (c) => <span className="text-xs font-medium text-ink">{c.recorded_by_name}</span>,
    },
    {
      key: "overall_status",
      label: "Hasil",
      render: (c) => (
        <Chip
          tone={c.overall_status === "normal" ? "good" : c.overall_status === "kritis" ? "crit" : "warn"}
          label={c.overall_status.replace(/_/g, " ").toUpperCase()}
        />
      ),
    },
    {
      key: "ptp_number",
      label: "PTP (SOP-BMRTI-09)",
      render: (c) =>
        c.ptp_number ? (
          <span className="font-mono text-xs font-semibold text-warn">
            {c.ptp_number} ({c.ptp_status})
          </span>
        ) : (
          <span className="text-xs text-muted">–</span>
        ),
    },
    {
      key: "aksi",
      label: "Aksi",
      sortable: false,
      render: (c) => (
        <button
          type="button"
          onClick={() => setPrintItem(c)}
          className="btn btn-secondary btn-sm"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Cetak .paper</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <KinraFilterBar
        fields={filterFields}
        activeCount={[facilityFilter, resultFilter].filter(Boolean).length}
        onReset={() => {
          setFacilityFilter("");
          setResultFilter("");
        }}
      />
      <div className="card">
        <KinraDataTable
          title="Checklist Audit Digital WWTP, WTP, & Pemanasan Genset (Mode Trial Run Hybrid)"
          data={filtered}
          columns={columns}
          searchKeys={["checklist_code", "facility_type", "recorded_by_name", "ptp_number"]}
          searchPlaceholder="Cari kode ceklis, fasilitas, petugas, atau nomor PTP..."
          exportFileName="checklist-audit-wwtp-kinra"
        />
      </div>

      {printItem && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPrintItem(null)}
        >
          <div
            className="bg-surface border border-[var(--line-2)] rounded-[16px] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between no-print">
              <div className="font-bold text-sm text-ink">
                Ringkasan Ceklis Audit Trial Run ({printItem.checklist_code})
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                  <Printer className="w-4 h-4" />
                  <span>Cetak Ringkasan</span>
                </button>
                <button type="button" onClick={() => setPrintItem(null)} className="icon-btn">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-[var(--page)]">
              <article className="paper">
                <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008187] mb-4">
                  <div>
                    <div className="text-base font-bold text-[#0f2629]">PT KAWASAN INDUSTRI NUSANTARA</div>
                    <div className="text-xs font-semibold text-[#008187]">
                      RINGKASAN CEKLIS OPERASIONAL DIGITAL (MODE TRANSISI TRIAL RUN)
                    </div>
                    <div className="text-xs text-[#34494c] mt-1">
                      Kode: <strong>{printItem.checklist_code}</strong> · Fasilitas: {printItem.facility_type.toUpperCase()} · Tanggal: {tanggalWib(printItem.inspection_date)} ({printItem.shift_or_slot})
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/kinra-logo.png" alt="KINRA" className="w-28 h-auto" />
                </div>
                <table className="w-full border-collapse text-xs text-[#0f2629] mb-6">
                  <thead>
                    <tr className="bg-[#008187] text-white">
                      <th className="p-2 text-left border border-[#006e73]">Kode</th>
                      <th className="p-2 text-left border border-[#006e73]">Butir Pemeriksaan</th>
                      <th className="p-2 text-left border border-[#006e73]">Status</th>
                      <th className="p-2 text-left border border-[#006e73]">Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printItem.items_payload.map((it) => (
                      <tr key={it.item_code}>
                        <td className="p-2 border border-[#cbd5e1] font-mono">{it.item_code}</td>
                        <td className="p-2 border border-[#cbd5e1]">{it.label}</td>
                        <td className="p-2 border border-[#cbd5e1] uppercase font-semibold">{it.status}</td>
                        <td className="p-2 border border-[#cbd5e1]">{it.note || "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="grid grid-cols-2 gap-6 text-xs text-[#0f2629] pt-4">
                  <div>
                    <div>Diperiksa Oleh (Petugas):</div>
                    <div className="h-14" />
                    <div className="font-bold underline">{printItem.recorded_by_name}</div>
                  </div>
                  <div>
                    <div>Diketahui / Diverifikasi Atasan:</div>
                    <div className="h-14" />
                    <div className="font-bold underline">Kepala Bagian Produksi Kawasan</div>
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
