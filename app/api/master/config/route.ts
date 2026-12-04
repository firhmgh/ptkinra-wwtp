import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/rbac";
import { getDemoStore } from "@/lib/server/demo-store";
import { getSupabaseAdmin } from "@/lib/server/supabase";

function canManage(session: Awaited<ReturnType<typeof getSession>>) {
  if (!session) return false;
  return (
    session.role === "superadmin_it" ||
    session.role === "ketua_tim" ||
    hasPermission(session, "status_config:manage") ||
    hasPermission(session, "surat:template_manage")
  );
}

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

export async function POST(req: Request) {
  const session = await getSession();
  if (!canManage(session)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await req.json();
  const store = getDemoStore();

  if (body.type === "step") {
    const nextNum =
      store.stepMaster.length > 0
        ? Math.max(...store.stepMaster.map((s) => s.step_number)) + 1
        : 1;
    const newStep = {
      step_number: nextNum,
      phase_code: String(body.phase_code || "verifikasi_admin"),
      phase_label: String(body.phase_label || "2. Verifikasi"),
      step_title: String(body.step_title || "Tahapan Pemeriksaan Baru").trim(),
      responsible_role: String(body.responsible_role || "reviewer"),
      sla_days: Math.max(0, Number(body.sla_days) || 0),
      sla_day_type: "workday" as const,
      default_status_code: "sedang_diperiksa" as const,
      description: String(body.description || "").trim(),
    };
    store.stepMaster.push(newStep);

    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from("wwtp_rkl_steps_master").upsert({
          step_number: newStep.step_number,
          phase_code: newStep.phase_code,
          phase_label: newStep.phase_label,
          step_title: newStep.step_title,
          responsible_role: newStep.responsible_role,
          sla_days: newStep.sla_days,
          sla_day_type: newStep.sla_day_type,
          default_status_code: newStep.default_status_code,
        });
      } catch {
        // Tetap simpan pada state aplikasi jika skema database berbeda
      }
    }

    return NextResponse.json({ ok: true, data: newStep });
  }

  return NextResponse.json({ error: "Tipe penambahan tidak dikenali." }, { status: 400 });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!canManage(session)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await req.json();
  const store = getDemoStore();
  const supabase = getSupabaseAdmin();

  if (body.type === "step") {
    const step = store.stepMaster.find((s) => s.step_number === Number(body.step_number));
    if (!step) {
      return NextResponse.json({ error: "Tahapan tidak ditemukan." }, { status: 404 });
    }
    if (typeof body.step_title === "string" && body.step_title.trim()) {
      step.step_title = body.step_title.trim();
    }
    if (typeof body.phase_label === "string" && body.phase_label.trim()) {
      step.phase_label = body.phase_label.trim();
    }
    if (typeof body.responsible_role === "string" && body.responsible_role.trim()) {
      step.responsible_role = body.responsible_role.trim();
    }
    if (typeof body.sla_days === "number" && body.sla_days >= 0) {
      step.sla_days = body.sla_days;
    }

    if (supabase) {
      try {
        await supabase
          .from("wwtp_rkl_steps_master")
          .update({
            step_title: step.step_title,
            phase_label: step.phase_label,
            responsible_role: step.responsible_role,
            sla_days: step.sla_days,
          })
          .eq("step_number", step.step_number);
      } catch {
        // Fallback aman
      }
    }

    return NextResponse.json({ ok: true, data: step });
  }

  if (body.type === "reorder_steps" && Array.isArray(body.orderedStepNumbers)) {
    const byNum = new Map(store.stepMaster.map((s) => [s.step_number, s]));
    const reordered = body.orderedStepNumbers
      .map((n: number) => byNum.get(Number(n)))
      .filter((s: unknown): s is (typeof store.stepMaster)[number] => Boolean(s));
    reordered.forEach((s: (typeof store.stepMaster)[number], idx: number) => {
      s.step_number = idx + 1;
    });
    store.stepMaster = reordered;
    return NextResponse.json({ ok: true, data: store.stepMaster });
  }

  if (body.type === "template") {
    const tpl = store.letterTemplates.find((t) => t.id === body.id);
    if (!tpl) {
      return NextResponse.json({ error: "Format surat tidak ditemukan." }, { status: 404 });
    }
    if (typeof body.template_name === "string" && body.template_name.trim()) {
      tpl.template_name = body.template_name.trim();
    }
    if (typeof body.number_pattern === "string" && body.number_pattern.trim()) {
      tpl.number_pattern = body.number_pattern.trim();
    }
    if (typeof body.body_template === "string") {
      tpl.body_template = body.body_template;
    }
    if (typeof body.footer_confidentiality_text === "string") {
      tpl.footer_confidentiality_text = body.footer_confidentiality_text;
    }
    if (typeof body.default_signatory_role === "string" && body.default_signatory_role.trim()) {
      tpl.default_signatory_role = body.default_signatory_role.trim();
    }
    tpl.updated_at = new Date().toISOString();

    if (supabase) {
      try {
        await supabase
          .from("wwtp_letter_templates")
          .update({
            template_name: tpl.template_name,
            number_pattern: tpl.number_pattern,
            body_template: tpl.body_template,
            footer_confidentiality_text: tpl.footer_confidentiality_text,
            default_signatory_role: tpl.default_signatory_role,
            updated_at: tpl.updated_at,
          })
          .eq("template_code", tpl.template_code);
      } catch {
        // Fallback aman
      }
    }

    return NextResponse.json({ ok: true, data: tpl });
  }

  return NextResponse.json({ error: "Tipe pembaruan tidak dikenali." }, { status: 400 });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!canManage(session)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await req.json();
  const store = getDemoStore();

  if (body.type === "step") {
    const targetNum = Number(body.step_number);
    const idx = store.stepMaster.findIndex((s) => s.step_number === targetNum);
    if (idx === -1) {
      return NextResponse.json({ error: "Tahapan tidak ditemukan." }, { status: 404 });
    }
    store.stepMaster.splice(idx, 1);
    store.stepMaster.forEach((s, i) => {
      s.step_number = i + 1;
    });
    return NextResponse.json({ ok: true, data: store.stepMaster });
  }

  return NextResponse.json({ error: "Tipe penghapusan tidak dikenali." }, { status: 400 });
}
