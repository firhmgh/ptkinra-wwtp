import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseConfigStatus } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      {
        status: "misconfigured",
        supabase_project: "cswwjdnrubytizjqcqyh",
        connected: false,
        missing_variables: cfg.missing,
        message: `Variabel environment Supabase belum lengkap: ${cfg.missing.join(", ")}`,
      },
      { status: 503 }
    );
  }

  try {
    const sb = getSupabaseAdmin();
    const { error } = await sb!.from("wwtp_status_configs").select("status_code").limit(1);
    return NextResponse.json({
      status: error ? "connected_needs_migration" : "connected",
      supabase_project: "cswwjdnrubytizjqcqyh",
      connected: !error,
      detail: error ? error.message : "Koneksi Supabase & tabel wwtp_* aktif.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        supabase_project: "cswwjdnrubytizjqcqyh",
        connected: false,
        detail: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
