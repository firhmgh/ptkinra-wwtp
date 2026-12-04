import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canAccessRoute, hasPermission } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { MasterConfigClient } from "@/components/pengaturan/MasterConfigClient";

export const dynamic = "force-dynamic";

export default async function MasterConfigPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessRoute(session.role, "/pengaturan/konfigurasi")) {
    redirect("/");
  }

  const store = getDemoStore();
  const unreadNotif = store.notifications.filter(
    (n) => n.recipient_user_id === session.id && !n.is_read
  ).length;
  const openBucket = store.submissions.filter((s) => s.status === "menunggu_reviewer").length;

  const canEdit =
    session.role === "superadmin_it" ||
    session.role === "ketua_tim" ||
    hasPermission(session, "status_config:manage") ||
    hasPermission(session, "surat:template_manage");

  return (
    <AppShell
      user={session}
      unreadNotifications={unreadNotif}
      openBucketCount={openBucket}
      eyebrow="Pengaturan · Konfigurasi Alur RKL-RPL & Surat"
      pageTitle="Master Tahapan, SLA, & Template Surat"
    >
      <MasterConfigClient
        initialSteps={store.stepMaster}
        initialTemplates={store.letterTemplates}
        canEdit={canEdit}
      />
    </AppShell>
  );
}
