"use client";

import React from "react";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";
import { Chip } from "@/components/kinra/Chip";
import { tanggalWib } from "@/lib/format";

export interface AuditLogRow {
  id: number | string;
  occurred_at: string;
  actor_name: string;
  actor_identifier: string;
  actor_role: string;
  action_code: string;
  entity_type: string;
  entity_id?: string | null;
  ip_address?: string | null;
}

export function AuditTrailTableClient({ rows }: { rows: AuditLogRow[] }) {
  const columns: DataColumn<AuditLogRow>[] = [
    {
      key: "id",
      label: "ID",
      exportValue: (r) => `#${r.id}`,
      render: (r) => <span className="font-mono text-xs text-muted">#{r.id}</span>,
    },
    {
      key: "occurred_at",
      label: "Waktu (WIB)",
      exportValue: (r) => tanggalWib(r.occurred_at, true),
      render: (r) => <span className="text-xs whitespace-nowrap">{tanggalWib(r.occurred_at, true)}</span>,
    },
    {
      key: "actor_name",
      label: "Aktor",
      exportValue: (r) => `${r.actor_name} (${r.actor_identifier})`,
      render: (r) => (
        <div>
          <div className="text-xs font-semibold text-ink">{r.actor_name}</div>
          <div className="font-mono text-[10.5px] text-muted">{r.actor_identifier}</div>
        </div>
      ),
    },
    {
      key: "actor_role",
      label: "Role",
      exportValue: (r) => r.actor_role,
      render: (r) => <span className="font-mono text-xs">{r.actor_role}</span>,
    },
    {
      key: "action_code",
      label: "Kode Aksi",
      exportValue: (r) => r.action_code,
      render: (r) => <Chip tone="brand" label={r.action_code} />,
    },
    {
      key: "entity_type",
      label: "Entitas",
      exportValue: (r) => `${r.entity_type}${r.entity_id ? ` (${r.entity_id})` : ""}`,
      render: (r) => (
        <span className="font-mono text-xs text-muted">
          {r.entity_type} {r.entity_id ? `(${r.entity_id})` : ""}
        </span>
      ),
    },
    {
      key: "ip_address",
      label: "IP",
      exportValue: (r) => r.ip_address || "–",
      render: (r) => <span className="font-mono text-xs text-muted">{r.ip_address || "–"}</span>,
    },
  ];

  return (
    <div className="card">
      <KinraDataTable
        title="Audit Trail Permanen & Riwayat Perubahan Sistem"
        sourceLabel="Sumber: Audit Trail SPI Dashboard WWTP PT KINRA"
        exportFileName="audit-trail-wwtp-kinra"
        data={rows}
        columns={columns}
        searchKeys={["actor_name", "actor_identifier", "actor_role", "action_code", "entity_type"]}
        searchPlaceholder="Cari aktor, role, kode aksi, atau entitas..."
        emptyMessage="Tidak ada catatan audit yang cocok dengan pencarian."
      />
    </div>
  );
}
