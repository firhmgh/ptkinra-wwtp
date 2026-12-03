import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedAdmin: SupabaseClient | null = null;

export function getSupabaseConfigStatus() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  const missing: string[] = [];
  if (!url || url.includes("your-supabase")) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!anonKey || anonKey.includes("your-supabase")) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!serviceKey || serviceKey.includes("your-supabase")) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  return {
    url,
    anonKey,
    serviceKey,
    missing,
    isConfigured: missing.length === 0,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigStatus().isConfigured;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.url || !cfg.serviceKey || cfg.url.includes("your-supabase") || cfg.serviceKey.includes("your-supabase")) {
    return null;
  }
  if (!cachedAdmin) {
    cachedAdmin = createClient(cfg.url, cfg.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedAdmin;
}
