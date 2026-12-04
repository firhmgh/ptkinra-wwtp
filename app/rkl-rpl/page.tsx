import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { filterSubmissionsByRole } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { RklListClient } from "@/components/rkl/RklListClient";

export const dynamic = "force-dynamic";

export default async function RklRplPage({
  searchParams,
}: {
  searchParams?: { tab?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const data = filterSubmissionsByRole(session, store.submissions);
  const initialTab = searchParams?.tab || "semua";

  const openBucketCount = store.submissions.filter((s) => s.status === "menunggu_reviewer").length;
  const unreadNotif = store.notifications.filter(
    (n) => n.recipient_user_id === session.id && !n.is_read
  ).length;

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucketCount}
      eyebrow="Dokumen Lingkungan · 4 Tahapan Utama (16 Langkah · Belum Final)"
      pageTitle="Pengurusan RKL-RPL Rinci"
    >
      <RklListClient user={session} initialData={data} initialTab={initialTab} />
    </AppShell>
  );
}
