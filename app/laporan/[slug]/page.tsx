import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { LaporanDetailClient } from "@/components/laporan/LaporanDetailClient";
import { LETTER_TYPE_LABELS, RKL_STATUS_META, angka, tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LaporanSlugPage({ params }: { params: { slug: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const isTenant = session.role === "tenant";
  const subs = isTenant
    ? store.submissions.filter((s) => s.tenant_id === session.tenant_id)
    : store.submissions;

  let title = "";
  let columns: Array<{ key: string; label: string; numeric?: boolean }> = [];
  let rows: Array<Record<string, unknown> & { id: string }> = [];

  switch (params.slug) {
    case "rkl-rpl":
      title = "Laporan Pengajuan RKL-RPL Rinci";
      columns = [
        { key: "register_number", label: "No. Register" },
        { key: "tenant_name", label: "Tenant" },
        { key: "project_title", label: "Judul Kegiatan" },
        { key: "step", label: "Tahapan" },
        { key: "status", label: "Status" },
        { key: "reviewer", label: "Reviewer" },
        { key: "sla", label: "SLA" },
      ];
      rows = subs.map((s) => ({
        id: s.id,
        register_number: s.register_number,
        tenant_name: s.tenant_name,
        project_title: s.project_title,
        step: `${s.current_step_number}/34 (${s.progress_percent}%)`,
        status: RKL_STATUS_META[s.status].label,
        reviewer: s.locked_by_name || "Belum diklaim",
        sla: s.sla_label || s.sla_status,
      }));
      break;

    case "aktivitas-reviewer":
      title = "Laporan Aktivitas Reviewer (4 Anggota Tim)";
      columns = [
        { key: "name", label: "Nama Reviewer" },
        { key: "nik", label: "NIK SAP" },
        { key: "claimed", label: "Total Diklaim", numeric: true },
        { key: "active", label: "Sedang Diperiksa", numeric: true },
        { key: "done", label: "Lolos / Selesai", numeric: true },
      ];
      rows = store.users
        .filter((u) => u.is_rkl_reviewer)
        .map((u) => {
          const mine = store.submissions.filter((s) => s.locked_by_user_id === u.id);
          return {
            id: u.id,
            name: u.full_name,
            nik: u.nik_sap || "–",
            claimed: mine.length,
            active: mine.filter((m) => m.status === "sedang_diperiksa").length,
            done: mine.filter((m) => ["menunggu_ketua_tim", "menunggu_direktur", "disetujui", "selesai"].includes(m.status)).length,
          };
        });
      break;

    case "kepatuhan-sla":
      title = "Laporan Kepatuhan SLA (SOP-BMRTI-06 & 07)";
      columns = [
        { key: "register_number", label: "No. Register" },
        { key: "tenant_name", label: "Tenant" },
        { key: "baseline", label: "Baseline", numeric: true },
        { key: "sla_status", label: "Status SLA" },
        { key: "sla_label", label: "Keterangan SLA" },
      ];
      rows = subs.map((s) => ({
        id: s.id,
        register_number: s.register_number,
        tenant_name: s.tenant_name,
        baseline: `${s.sla_baseline_days} Hari`,
        sla_status: s.sla_status.toUpperCase(),
        sla_label: s.sla_label || "–",
      }));
      break;

    case "revisi-tenant":
      title = "Laporan Revisi & Catatan Pemeriksa";
      columns = [
        { key: "reviewer", label: "Pemeriksa (NIK SAP)" },
        { key: "decision", label: "Keputusan" },
        { key: "note", label: "Catatan Kekurangan / Verifikasi" },
        { key: "created_at", label: "Waktu (WIB)" },
      ];
      rows = store.reviewNotes.map((n) => ({
        id: n.id,
        reviewer: `${n.reviewer_name_snapshot} (${n.reviewer_nik_snapshot || "–"})`,
        decision: n.decision,
        note: n.note_text,
        created_at: tanggalWib(n.created_at, true),
      }));
      break;

    case "keputusan":
      title = "Laporan Keputusan & Administrasi Surat Resmi";
      columns = [
        { key: "letter_number", label: "No. Surat" },
        { key: "type", label: "Jenis Surat" },
        { key: "tenant_name", label: "Tenant" },
        { key: "signatory", label: "Penandatangan" },
        { key: "status", label: "Status" },
      ];
      rows = (isTenant
        ? store.letters.filter((l) => l.tenant_id === session.tenant_id)
        : store.letters
      ).map((l) => ({
        id: l.id,
        letter_number: l.letter_number,
        type: LETTER_TYPE_LABELS[l.letter_type],
        tenant_name: l.tenant_name,
        signatory: l.signatory_name_snapshot,
        status: l.status.toUpperCase(),
      }));
      break;

    case "wtp-wwtp":
      title = "Laporan Operasional WTP & WWTP";
      columns = [
        { key: "tenant_name", label: "Tenant" },
        { key: "period", label: "Periode" },
        { key: "wtp", label: "WTP (m³)", numeric: true },
        { key: "wwtp", label: "WWTP (m³)", numeric: true },
        { key: "source", label: "Sumber" },
      ];
      rows = store.utilityRecords.map((u) => ({
        id: u.id,
        tenant_name: u.tenant_name,
        period: `${u.period_year}-${String(u.period_month).padStart(2, "0")}`,
        wtp: angka(u.wtp_clean_water_m3),
        wwtp: angka(u.wwtp_wastewater_m3),
        source: u.source_reference,
      }));
      break;

    case "listrik":
      title = "Laporan Konsumsi Listrik & Ketenagakerjaan";
      columns = [
        { key: "tenant_name", label: "Tenant" },
        { key: "kwh", label: "Listrik (kWh)", numeric: true },
        { key: "wni", label: "WNI", numeric: true },
        { key: "wna", label: "WNA", numeric: true },
      ];
      rows = store.utilityRecords.map((u) => ({
        id: u.id,
        tenant_name: u.tenant_name,
        kwh: angka(u.electricity_kwh),
        wni: angka(u.employees_wni),
        wna: angka(u.employees_wna),
      }));
      break;

    case "semesteran":
      title = "Laporan Lingkungan Semesteran (S2 2026)";
      columns = [
        { key: "tenant_name", label: "Tenant" },
        { key: "period", label: "Periode" },
        { key: "status", label: "Status" },
        { key: "receipt", label: "No. Bukti Lapor" },
      ];
      rows = (isTenant
        ? store.semesterReports.filter((r) => r.tenant_id === session.tenant_id)
        : store.semesterReports
      ).map((r) => ({
        id: r.id,
        tenant_name: r.tenant_name,
        period: `S${r.semester} ${r.report_year}`,
        status: r.status,
        receipt: r.receipt_number || "–",
      }));
      break;

    case "checklist-audit":
      title = "Laporan Checklist Audit & PTP (SOP-BMRTI-09)";
      columns = [
        { key: "code", label: "Kode Ceklis" },
        { key: "facility", label: "Fasilitas" },
        { key: "date", label: "Tanggal" },
        { key: "result", label: "Hasil" },
        { key: "ptp", label: "PTP" },
      ];
      rows = store.checklists.map((c) => ({
        id: c.id,
        code: c.checklist_code,
        facility: c.facility_type.toUpperCase(),
        date: tanggalWib(c.inspection_date),
        result: c.overall_status.toUpperCase(),
        ptp: c.ptp_number || "–",
      }));
      break;

    case "ispu":
      title = "Laporan Monitoring Kualitas Udara ISPU";
      columns = [
        { key: "station", label: "Stasiun" },
        { key: "time", label: "Waktu (WIB)" },
        { key: "score", label: "Skor ISPU", numeric: true },
        { key: "category", label: "Kategori" },
        { key: "param", label: "Parameter Kritis" },
      ];
      rows = store.ispuReadings.map((r) => ({
        id: r.id,
        station: r.station_code || "–",
        time: tanggalWib(r.measured_at, true),
        score: angka(r.ispu_score),
        category: r.ispu_category.toUpperCase(),
        param: r.critical_parameter,
      }));
      break;

    default:
      notFound();
  }

  return (
    <AppShell user={session} eyebrow="Modul Laporan Terperinci" pageTitle={title}>
      <LaporanDetailClient title={title} slug={params.slug} rows={rows} columns={columns} />
    </AppShell>
  );
}
