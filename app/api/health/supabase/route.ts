import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/server/supabase";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({
      status: "demo_mode",
      supabase_project: "cswwjdnrubytizjqcqyh",
      connected: false,
      message: "Variabel lingkungan Supabase belum diisi; berjalan pada mode DEMO lokal yang konsisten dengan PRD v2.0.",
    });
  }

  try {
    const sb = getSupabaseAdmin();
    const { error } = await sb!.from("wwtp_status_configs").select("status_code").limit(1);
    return NextResponse.json({
      status: error ? "connected_needs_migration" : "connected",
      supabase_project: "cswwjdnrubytizjqcqyh",
      connected: !error,
      detail: error ? error.message : "Tabel wwtp_* siap.",
    });
  } catch (err) {
    return NextResponse.json({
      status: "error",
      supabase_project: "cswwjdnrubytizjqcqyh",
      connected: false,
      detail: err instanceof Error ? err.message : "Unknown error",
    });
  }
}
