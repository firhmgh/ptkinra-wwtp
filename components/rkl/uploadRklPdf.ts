"use client";

import { createClient } from "@supabase/supabase-js";
import { RKL_MAX_BYTES } from "@/lib/rkl-ui";

/** Validasi di browser (PDF, ≤ 50 MB) lalu unggah langsung ke bucket privat via signed upload URL dari server. */
export async function uploadRklPdf(
  file: File,
  purpose: "rkl_submission" | "sidang_invitation" = "rkl_submission"
): Promise<{ path: string; filename: string }> {
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Berkas harus berformat PDF.");
  }
  if (file.size <= 0) throw new Error("Berkas kosong.");
  if (file.size > RKL_MAX_BYTES) throw new Error("Ukuran berkas melebihi batas 50 MB.");

  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...Array.from(head)) !== "%PDF-") {
    throw new Error("Isi berkas bukan dokumen PDF yang valid.");
  }

  const res = await fetch("/api/rkl-rpl/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, size: file.size, mime: file.type, purpose }),
  });
  const json = await res.json();
  if (!res.ok || !json.status) throw new Error(json.message || "Gagal menyiapkan unggahan.");

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { error } = await sb.storage
    .from("rkl-documents")
    .uploadToSignedUrl(json.data.path, json.data.token, file, { contentType: "application/pdf" });
  if (error) throw new Error(`Unggah gagal: ${error.message}`);

  return { path: json.data.path, filename: file.name };
}
