"use client";

import React from "react";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";

interface Props {
  title: string;
  slug: string;
  rows: Array<Record<string, unknown> & { id: string }>;
  columns: Array<{ key: string; label: string; numeric?: boolean }>;
}

export function LaporanDetailClient({ title, slug, rows, columns }: Props) {
  const dataCols: DataColumn<Record<string, unknown> & { id: string }>[] = columns.map((c) => ({
    key: c.key,
    label: c.label,
    numeric: c.numeric,
    render: (row) => (
      <span className={c.numeric ? "font-mono tnum" : "text-xs"}>
        {String(row[c.key] ?? "–")}
      </span>
    ),
  }));

  return (
    <div className="card">
      <KinraDataTable
        title={title}
        data={rows}
        columns={dataCols}
        exportFileName={`laporan-${slug}-kinra`}
        searchPlaceholder={`Cari di ${title}...`}
      />
    </div>
  );
}
