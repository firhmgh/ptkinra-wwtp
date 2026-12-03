import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { RklListClient } from "@/components/rkl/RklListClient";

export const dynamic = "force-dynamic";

export default async function RklRplPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const data =
    session.role === "tenant"
      ? store.submissions.filter((s) => s.tenant_id === session.tenant_id)
      : store.submissions;

  const openBucketCount = store.submissions.filter((s) => s.status === "menunggu_reviewer").length;
  const unreadNotif = store.notifications.filter(
    (n) => n.recipient_user_id === session.id && !n.is_read
  ).length;

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucketCount}
      eyebrow="Dokumen Lingkungan · Matriks 34 Langkah"
      pageTitle="Pengurusan RKL-RPL Rinci & Satu Keranjang Review"
    >
      <RklListClient user={session} initialData={data} />
    </AppShell>
  );
}
