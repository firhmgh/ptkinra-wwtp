import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canAccessTenantRecord } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { AppShell } from "@/components/shell/AppShell";
import { SuratPaperClient } from "@/components/surat/SuratPaperClient";

export const dynamic = "force-dynamic";

export default async function SuratPratinjauPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const store = getDemoStore();
  const letter = store.letters.find((l) => l.id === params.id);
  if (!letter) notFound();
  if (!canAccessTenantRecord(session, letter.tenant_id)) {
    redirect("/surat-resmi");
  }

  return (
    <AppShell
      user={session}
      eyebrow={`Pratinjau Surat Resmi · ${letter.letter_number}`}
      pageTitle={letter.subject}
    >
      <SuratPaperClient letter={letter} />
    </AppShell>
  );
}
