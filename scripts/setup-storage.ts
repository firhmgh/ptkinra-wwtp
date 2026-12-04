import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

async function main() {
  const opts = { public: false, fileSizeLimit: 52428800, allowedMimeTypes: ["application/pdf"] };
  const { data: existing } = await sb.storage.getBucket("rkl-documents");
  const res = existing
    ? await sb.storage.updateBucket("rkl-documents", opts)
    : await sb.storage.createBucket("rkl-documents", opts);
  console.log(existing ? "updated" : "created", res.error?.message ?? "OK");
  const { data } = await sb.storage.getBucket("rkl-documents");
  console.log(JSON.stringify(data));
}
main();
