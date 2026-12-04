import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canAccessTenantRecord } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { RklDocPaperClient } from "@/components/rkl/RklDocPaperClient";

export const dynamic = "force-dynamic";

export default async function RklDocPratinjauPage({
  params,
}: {
  params: { id: string; docId: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const sub = store.submissions.find((s) => s.id === params.id);
  if (!sub) notFound();
  if (!canAccessTenantRecord(session, sub.tenant_id)) {
    redirect("/rkl-rpl");
  }

  const docItem =
    params.docId === "lembar-verifikasi"
      ? null
      : store.documents.find((d) => d.id === params.docId && d.entity_id === sub.id) || null;
  const notes = store.reviewNotes.filter((n) => n.submission_id === sub.id);

  return (
    <AppShell
      user={session}
      eyebrow={`Pratinjau Dokumen RKL-RPL · ${sub.register_number}`}
    >
      <RklDocPaperClient submission={sub} document={docItem} notes={notes} />
    </AppShell>
  );
}
