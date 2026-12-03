"use client";

import React from "react";
import type { WwtpTenant } from "@/lib/types";
import { angka } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

export function TenantTableClient({ tenants }: { tenants: WwtpTenant[] }) {
  const columns: DataColumn<WwtpTenant>[] = [
    {
      key: "tenant_code",
      label: "Kode Tenant",
      render: (t) => <span className="font-mono text-xs font-semibold text-brand">{t.tenant_code}</span>,
    },
    {
      key: "company_name",
      label: "Perusahaan & PIC",
      render: (t) => (
        <div>
          <div className="font-semibold text-xs text-ink">{t.company_name}</div>
          <div className="text-[11px] text-muted">{t.pic_name} · {t.pic_email}</div>
        </div>
      ),
    },
    {
      key: "operational_status",
      label: "Status Operasi",
      render: (t) => (
        <Chip
          tone={t.operational_status === "beroperasi" ? "good" : "warn"}
          label={t.operational_status.toUpperCase()}
        />
      ),
    },
    {
      key: "marketing_area_ha",
      label: "Luas / Kavling",
      numeric: true,
      exportValue: (t) => `${t.marketing_area_ha} Ha (${t.marketing_plot_count} kavling)`,
      render: (t) => (
        <div className="text-right">
          <div className="font-mono text-xs font-semibold">{angka(t.marketing_area_ha)} Ha</div>
          <div className="text-[11px] text-muted">{t.marketing_plot_count} kavling</div>
        </div>
      ),
    },
    {
      key: "plot_discrepancy_flag",
      label: "Validasi Kavling",
      exportValue: (t) => (t.plot_discrepancy_flag ? t.plot_discrepancy_note || "Selisih" : "Sesuai"),
      render: (t) =>
        t.plot_discrepancy_flag ? (
          <Chip tone="warn" label="Flag Selisih BPMPJ" />
        ) : (
          <Chip tone="good" label="Tervalidasi" />
        ),
    },
    {
      key: "planned_wtp_m3_month",
      label: "Rencana WTP/WWTP",
      numeric: true,
      exportValue: (t) => `${t.planned_wtp_m3_month} / ${t.planned_wwtp_m3_month} m3`,
      render: (t) => (
        <span className="font-mono text-xs">
          {angka(t.planned_wtp_m3_month)} / {angka(t.planned_wwtp_m3_month)} m³
        </span>
      ),
    },
    {
      key: "actual_employees_wni",
      label: "Karyawan Aktual",
      numeric: true,
      exportValue: (t) => `${t.actual_employees_wni} WNI / ${t.actual_employees_wna} WNA`,
      render: (t) => (
        <span className="font-mono text-xs">
          {angka(t.actual_employees_wni)} WNI · {angka(t.actual_employees_wna)} WNA
        </span>
      ),
    },
  ];

  return (
    <div className="card">
      <KinraDataTable
        title="Direktori Profil Tenant Kawasan KEK Sei Mangkei"
        data={tenants}
        columns={columns}
        searchKeys={["tenant_code", "company_name", "pic_name"]}
        searchPlaceholder="Cari kode tenant, nama perusahaan, atau PIC..."
        exportFileName="direktori-tenant-kinra"
      />
    </div>
  );
}
