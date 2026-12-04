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
  for (const t of ["wwtp_tenants", "wwtp_users", "wwtp_rkl_step_master", "wwtp_rkl_submissions", "wwtp_documents", "wwtp_rkl_review_notes", "wwtp_audit_logs"]) {
    const { count, error } = await sb.from(t).select("*", { count: "exact", head: true });
    console.log(t, count, error?.message ?? "");
  }
  const { data: users } = await sb.from("wwtp_users").select("id, login_identifier, role, tenant_id, is_rkl_reviewer, full_name");
  console.log(JSON.stringify(users, null, 0));
  const { data: al } = await sb.from("wwtp_audit_logs").select("*").limit(1);
  console.log("audit cols", al && al[0] ? Object.keys(al[0]) : al);
  const { data: rn } = await sb.from("wwtp_rkl_review_notes").select("*").limit(1);
  console.log("note cols", rn);
  const { data: steps } = await sb.from("wwtp_rkl_step_master").select("step_number").order("step_number");
  console.log("steps", steps?.map((s) => s.step_number).join(","));
  const { data: buckets } = await sb.storage.listBuckets();
  console.log("buckets", buckets?.map((b) => `${b.name}:${b.public}:${b.file_size_limit}`));
}
main();
