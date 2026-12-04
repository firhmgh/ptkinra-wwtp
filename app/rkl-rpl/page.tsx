import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canReview, listSubmissions, type RklRow } from "@/lib/server/rkl-repo";
import { AppShell } from "@/components/shell/AppShell";
import { RklListClient } from "@/components/rkl/RklListClient";

export const dynamic = "force-dynamic";

export default async function RklRplPage({ searchParams }: { searchParams?: { tab?: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  let data: RklRow[] = [];
  let loadError: string | null = null;
  try {
    data = await listSubmissions(session);
  } catch (e) {
    loadError = e instanceof Error ? e.message : "Gagal memuat data.";
  }

  const isTenant = session.role === "tenant";

  return (
    <AppShell
      user={session}
      eyebrow={isTenant ? "Portal Tenant · Dokumen RKL-RPL" : "Pemeriksaan Dokumen RKL-RPL"}
      pageTitle={isTenant ? "Pengajuan RKL-RPL Saya" : "Pemeriksaan RKL-RPL"}
    >
      {loadError && <div className="card mb-4 text-xs font-semibold text-[var(--txt-bad)]">{loadError}</div>}
      <RklListClient user={session} initialData={data} initialTab={searchParams?.tab || "semua"} canReview={canReview(session)} />
    </AppShell>
  );
}
