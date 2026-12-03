import "server-only";
import { createClient } from "@supabase/supabase-js";

export function toInternalAuthEmail(nikSap: string): string {
  return `${nikSap.trim().toLowerCase()}@internal.kinra-wwtp.local`;
}

export function createSupabaseAuthClient() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anonKey) {
    throw new Error(
      "Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum tersedia."
    );
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
