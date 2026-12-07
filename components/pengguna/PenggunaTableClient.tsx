"use client";

import React from "react";
import { KinraDataTable, type DataColumn } from "@/components/kinra/KinraDataTable";
import { Chip } from "@/components/kinra/Chip";
import { ROLE_LABELS } from "@/lib/format";
import type { UserRole } from "@/lib/types";

export interface PenggunaRow {
  id: string;
  nik_sap: string | null;
  email: string | null;
  login_identifier: string;
  full_name: string;
  role: string;
  unit_kerja: string | null;
  is_rkl_reviewer: boolean;
  is_active: boolean;
}

export function PenggunaTableClient({ rows }: { rows: PenggunaRow[] }) {
  const columns: DataColumn<PenggunaRow>[] = [
    {
      key: "full_name",
      label: "Nama Lengkap",
      exportValue: (u) => u.full_name,
      render: (u) => <span className="text-xs font-semibold text-ink">{u.full_name}</span>,
    },
    {
      key: "login_identifier",
      label: "Login Identifier (NIK SAP / Email)",
      exportValue: (u) => u.login_identifier,
      render: (u) => <span className="font-mono text-xs text-brand">{u.login_identifier}</span>,
    },
    {
      key: "role",
      label: "Role Sistem",
      exportValue: (u) => ROLE_LABELS[u.role as UserRole] || u.role,
      render: (u) => <Chip tone="info" label={ROLE_LABELS[u.role as UserRole] || u.role} />,
    },
    {
      key: "unit_kerja",
      label: "Unit Kerja / Perusahaan",
      exportValue: (u) => u.unit_kerja || "–",
      render: (u) => <span className="text-xs text-muted">{u.unit_kerja || "–"}</span>,
    },
    {
      key: "is_rkl_reviewer",
      label: "Reviewer",
      exportValue: (u) => (u.is_rkl_reviewer ? "Ya" : "Tidak"),
      render: (u) => (
        <Chip tone={u.is_rkl_reviewer ? "good" : "na"} label={u.is_rkl_reviewer ? "Ya" : "Tidak"} />
      ),
    },
    {
      key: "is_active",
      label: "Status",
      exportValue: (u) => (u.is_active ? "Aktif" : "Nonaktif"),
      render: (u) => (
        <Chip tone={u.is_active ? "good" : "crit"} label={u.is_active ? "Aktif" : "Nonaktif"} />
      ),
    },
  ];

  return (
    <div className="card">
      <KinraDataTable
        title="Daftar Akun Pengguna Dashboard WWTP PT KINRA"
        sourceLabel="Sumber: Manajemen Pengguna Supabase Auth PT KINRA"
        exportFileName="daftar-pengguna-wwtp-kinra"
        data={rows}
        columns={columns}
        searchKeys={["full_name", "login_identifier", "role", "unit_kerja"]}
        searchPlaceholder="Cari nama, NIK SAP/email, role, atau unit kerja..."
        emptyMessage="Tidak ada akun pengguna yang cocok dengan pencarian."
      />
    </div>
  );
}
