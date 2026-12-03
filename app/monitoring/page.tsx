import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { RKL_STATUS_META, SLA_STATUS_META, tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MonitoringPage({
  searchParams,
}: {
  searchParams?: { id?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const list =
    session.role === "tenant"
      ? store.submissions.filter((s) => s.tenant_id === session.tenant_id)
      : store.submissions;

  const selected = list.find((s) => s.id === searchParams?.id) || list[0];

  return (
    <AppShell
      user={session}
      eyebrow="Monitoring & Tracking 34 Langkah"
      pageTitle="Timeline Progres RKL-RPL Rinci & Deteksi Bottleneck SLA"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card space-y-2.5">
          <div className="eyebrow mb-2">Pilih Pengajuan ({list.length})</div>
          {list.map((s) => {
            const active = selected?.id === s.id;
            const st = RKL_STATUS_META[s.status];
            return (
              <Link
                key={s.id}
                href={`/monitoring?id=${s.id}`}
                className={`block p-3 rounded-smcard border transition-colors ${
                  active
                    ? "bg-surface-3 border-brand"
                    : "bg-surface-2 border-[var(--line)] hover:border-[var(--line-2)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-brand">{s.register_number}</span>
                  <span className="font-mono text-xs font-semibold">{s.progress_percent}%</span>
                </div>
                <div className="text-xs font-semibold text-ink mt-1 truncate">{s.tenant_name}</div>
                <div className="mt-1.5 flex items-center justify-between">
                  <Chip tone={st.tone} label={st.label} />
                  <span className="font-mono text-[11px] text-muted">
                    Step {s.current_step_number}/34
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="card lg:col-span-2">
          {!selected ? (
            <p className="text-sm text-muted">Tidak ada pengajuan untuk dipantau.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--line)]">
                <div>
                  <div className="eyebrow">{selected.register_number}</div>
                  <h2 className="text-lg font-bold text-ink">{selected.project_title}</h2>
                  <p className="text-xs text-muted mt-0.5">
                    {selected.tenant_name} · Diajukan {tanggalWib(selected.submitted_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Chip
                    tone={SLA_STATUS_META[selected.sla_status].tone}
                    label={selected.sla_label || SLA_STATUS_META[selected.sla_status].label}
                  />
                  <Link href={`/rkl-rpl/${selected.id}`} className="btn btn-primary btn-sm">
                    Buka Detail
                  </Link>
                </div>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-muted">Progres Keseluruhan Matriks 34 Langkah</span>
                  <strong className="font-mono text-ink">{selected.progress_percent}%</strong>
                </div>
                <div className="w-full h-2.5 rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${selected.progress_percent}%`,
                      background: "linear-gradient(90deg, var(--biru), var(--brand))",
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {store.stepMaster.map((st) => {
                  const done = st.step_number < selected.current_step_number || selected.status === "selesai";
                  const active = st.step_number === selected.current_step_number && selected.status !== "selesai";
                  return (
                    <div
                      key={st.step_number}
                      className={`p-3 rounded-smcard border flex items-center justify-between gap-3 ${
                        active
                          ? "bg-[color-mix(in_srgb,var(--brand)_10%,var(--surface-2))] border-brand"
                          : "bg-surface-2 border-[var(--line)]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                            done
                              ? "bg-good/20 text-txt-good"
                              : active
                              ? "bg-brand/20 text-brand"
                              : "bg-surface-3 text-muted"
                          }`}
                        >
                          {st.step_number}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-ink truncate">{st.step_title}</div>
                          <div className="text-[11px] text-muted">
                            {st.phase_label} · PJ: <span className="font-mono">{st.responsible_role}</span>
                          </div>
                        </div>
                      </div>
                      <Chip
                        tone={done ? "good" : active ? "brand" : "na"}
                        label={done ? "Selesai" : active ? "Berjalan" : "Belum"}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
