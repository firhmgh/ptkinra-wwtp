import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }
  const store = getDemoStore();
  return NextResponse.json({
    steps: store.stepMaster,
    templates: store.letterTemplates,
  });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }
  if (!hasPermission(session, "status_config:manage") && !hasPermission(session, "surat:template_manage") && session.role !== "ketua_tim") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await req.json();
  const store = getDemoStore();

  if (body.type === "step") {
    const step = store.stepMaster.find((s) => s.step_number === Number(body.step_number));
    if (!step) {
      return NextResponse.json({ error: "Langkah tidak ditemukan." }, { status: 404 });
    }
    if (typeof body.step_title === "string" && body.step_title.trim()) {
      step.step_title = body.step_title.trim();
    }
    if (typeof body.phase_label === "string" && body.phase_label.trim()) {
      step.phase_label = body.phase_label.trim();
    }
    if (typeof body.sla_days === "number" && body.sla_days >= 0) {
      step.sla_days = body.sla_days;
    }
    return NextResponse.json({ ok: true, data: step });
  }

  if (body.type === "template") {
    const tpl = store.letterTemplates.find((t) => t.id === body.id);
    if (!tpl) {
      return NextResponse.json({ error: "Template surat tidak ditemukan." }, { status: 404 });
    }
    if (typeof body.template_name === "string" && body.template_name.trim()) {
      tpl.template_name = body.template_name.trim();
    }
    if (typeof body.body_template === "string") {
      tpl.body_template = body.body_template;
    }
    if (typeof body.number_pattern === "string" && body.number_pattern.trim()) {
      tpl.number_pattern = body.number_pattern.trim();
    }
    tpl.updated_at = new Date().toISOString();
    return NextResponse.json({ ok: true, data: tpl });
  }

  return NextResponse.json({ error: "Tipe pembaruan tidak dikenali." }, { status: 400 });
}
