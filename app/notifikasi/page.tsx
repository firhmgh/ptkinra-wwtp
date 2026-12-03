import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { Chip } from "@/components/kinra/Chip";
import { tanggalWib } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NotifikasiPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const list = store.notifications.filter((n) => n.recipient_user_id === session.id);

  return (
    <AppShell user={session} eyebrow="Notifikasi In-App" pageTitle="Pusat Notifikasi Pribadi">
      <div className="card space-y-3">
        {list.length === 0 ? (
          <p className="text-sm text-muted">Belum ada notifikasi untuk akun Anda.</p>
        ) : (
          list.map((n) => (
            <Link
              key={n.id}
              href={n.target_href}
              className="block p-4 rounded-smcard bg-surface-2 border border-[var(--line)] hover:border-brand transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-bold text-ink">{n.title}</span>
                <Chip tone={n.severity} label={n.category} />
              </div>
              <p className="text-xs text-ink-2">{n.body}</p>
              <div className="text-[11px] font-mono text-muted mt-1.5">
                {tanggalWib(n.created_at, true)}
              </div>
            </Link>
          ))
        )}
      </div>
    </AppShell>
  );
}
