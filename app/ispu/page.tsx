import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { ISPU_META, angka, tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function IspuPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();

  return (
    <AppShell
      user={session}
      eyebrow="Monitoring Kualitas Udara Kawasan · IoT ISPU (TBD-19)"
      pageTitle="Indeks Standar Pencemar Udara (ISPU) KEK Sei Mangkei"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
        {store.ispuStations.map((st) => (
          <div key={st.id} className="card space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-brand font-bold">{st.station_code}</span>
              <Chip
                tone={st.status === "aktif" ? "good" : "warn"}
                label={st.status === "aktif" ? "Aktif (Uji Manual DEMO)" : "Menunggu Pemasangan IoT"}
              />
            </div>
            <h2 className="text-base font-bold text-ink">{st.station_name}</h2>
            <p className="text-xs text-muted">{st.location_desc}</p>
            <div className="text-[11px] font-mono text-muted">
              Heartbeat terakhir: {st.last_heartbeat_at ? tanggalWib(st.last_heartbeat_at, true) : "Belum ada perangkat IoT terhubung"}
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="text-base font-bold text-ink mb-3">Riwayat Pembacaan ISPU</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Stasiun</th>
                <th>Waktu Pengukuran (WIB)</th>
                <th className="num">Skor ISPU</th>
                <th>Kategori</th>
                <th>Parameter Kritis</th>
                <th>Sumber</th>
              </tr>
            </thead>
            <tbody>
              {store.ispuReadings.map((r) => {
                const meta = ISPU_META[r.ispu_category] || ISPU_META.baik;
                return (
                  <tr key={r.id}>
                    <td className="font-mono text-xs font-semibold text-brand">{r.station_code}</td>
                    <td className="text-xs">{tanggalWib(r.measured_at, true)}</td>
                    <td className="num font-bold text-ink">{angka(r.ispu_score)}</td>
                    <td>
                      <Chip tone={meta.tone} label={meta.label} />
                    </td>
                    <td className="font-mono text-xs">{r.critical_parameter}</td>
                    <td className="text-xs text-muted">{r.ingest_source}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
