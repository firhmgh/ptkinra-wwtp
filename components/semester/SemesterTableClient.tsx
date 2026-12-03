"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import type { SemesterReport } from "@/lib/types";
import { tanggalWib } from "@/lib/format";
import { Chip } from "@/components/kinra/Chip";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

export function SemesterTableClient({ reports }: { reports: SemesterReport[] }) {
  const router = useRouter();

  const columns: DataColumn<SemesterReport>[] = [
    {
      key: "tenant_name",
      label: "Tenant",
      render: (r) => <span className="font-semibold text-xs text-ink">{r.tenant_name}</span>,
    },
    {
      key: "report_year",
      label: "Periode",
      exportValue: (r) => `S${r.semester} ${r.report_year}`,
      render: (r) => <span className="font-mono text-xs">S{r.semester} {r.report_year}</span>,
    },
    {
      key: "template_version",
      label: "Template",
      render: (r) => <span className="font-mono text-xs">{r.template_version}</span>,
    },
    {
      key: "submitted_at",
      label: "Tgl Unggah",
      render: (r) => <span className="text-xs whitespace-nowrap">{tanggalWib(r.submitted_at)}</span>,
    },
    {
      key: "status",
      label: "Status Verifikasi",
      render: (r) => (
        <Chip
          tone={
            r.status === "diterima_terbit_bukti"
              ? "good"
              : r.status === "ditolak_format"
              ? "crit"
              : "warn"
          }
          label={r.status.replace(/_/g, " ").toUpperCase()}
        />
      ),
    },
    {
      key: "receipt_number",
      label: "No. Bukti Lapor Digital",
      render: (r) => (
        <span className="font-mono text-xs text-brand font-semibold">
          {r.receipt_number || "–"}
        </span>
      ),
    },
    {
      key: "aksi",
      label: "Aksi",
      sortable: false,
      render: (r) => (
        <Link href={`/laporan-semester/${r.id}/pratinjau`} className="btn btn-primary btn-sm">
          <Printer className="w-3.5 h-3.5" />
          <span>Pratinjau / PDF</span>
        </Link>
      ),
    },
  ];

  return (
    <div className="card">
      <KinraDataTable
        title="Laporan Lingkungan Semesteran (Wajib Template Baku S2 2026)"
        data={reports}
        columns={columns}
        searchKeys={["tenant_name", "receipt_number", "template_version"]}
        searchPlaceholder="Cari tenant atau nomor bukti lapor..."
        exportFileName="laporan-semesteran-kinra"
        onRowClick={(r) => router.push(`/laporan-semester/${r.id}/pratinjau`)}
      />
    </div>
  );
}
