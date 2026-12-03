import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canAccessTenantRecord } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { RklDetailClient } from "@/components/rkl/RklDetailClient";

export const dynamic = "force-dynamic";

export default async function RklDetailPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const sub = store.submissions.find((s) => s.id === params.id);
  if (!sub) notFound();
  if (!canAccessTenantRecord(session, sub.tenant_id)) {
    redirect("/rkl-rpl");
  }

  const notes = store.reviewNotes.filter((n) => n.submission_id === sub.id);
  const docs = store.documents.filter((d) => d.entity_id === sub.id);

  return (
    <AppShell
      user={session}
      eyebrow={`Detail RKL-RPL · ${sub.register_number}`}
      pageTitle={sub.project_title}
    >
      <RklDetailClient
        user={session}
        initialSubmission={sub}
        steps={store.stepMaster}
        initialNotes={notes}
        initialDocs={docs}
      />
    </AppShell>
  );
}
