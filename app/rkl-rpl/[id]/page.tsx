import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  RklError,
  canApproveAsKetua,
  canManageSidang,
  canReview,
  getSubmission,
  listDocuments,
  listInvitationDocuments,
  listTimeline,
} from "@/lib/server/rkl-repo";
import { AppShell } from "@/components/shell/AppShell";
import { RklDetailClient } from "@/components/rkl/RklDetailClient";

export const dynamic = "force-dynamic";

export default async function RklDetailPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  let sub;
  try {
    sub = await getSubmission(params.id, session);
  } catch (e) {
    if (e instanceof RklError && e.status === 403) redirect("/rkl-rpl");
    notFound();
  }
  const [docs, invitationDocs, events] = await Promise.all([
    listDocuments(sub.id),
    listInvitationDocuments(sub.id),
    listTimeline(sub.id),
  ]);

  return (
    <AppShell user={session} eyebrow="Detail Pengajuan RKL-RPL">
      <RklDetailClient
        user={session}
        sub={sub}
        docs={docs}
        invitationDocs={invitationDocs}
        events={events}
        canReview={canReview(session)}
        canApproveKetua={canApproveAsKetua(session, sub.locked_by_user_id)}
        canManageSidang={canManageSidang(session)}
      />
    </AppShell>
  );
}
