import { createClient } from "npm:@supabase/supabase-js@2";

const jsonHeaders = { "Content-Type": "application/json" };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers: jsonHeaders, status });
}

function retentionDays(name: string, fallback: number) {
  const value = Number(Deno.env.get(name) ?? fallback);
  return Number.isInteger(value) && value >= 30 && value <= 3650
    ? value
    : fallback;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const expectedSecret = Deno.env.get("CLEANUP_JOB_SECRET");
  const suppliedSecret = request.headers.get("x-cleanup-secret");

  if (!expectedSecret || suppliedSecret !== expectedSecret) {
    return json({ error: "Unauthorized cleanup request." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: "Cleanup is not configured." }, 500);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await adminClient.rpc(
    "cleanup_old_operational_data",
    {
      announcement_retention_days: retentionDays(
        "ANNOUNCEMENT_RETENTION_DAYS",
        180,
      ),
      inactive_push_token_retention_days: retentionDays(
        "INACTIVE_PUSH_TOKEN_RETENTION_DAYS",
        90,
      ),
    },
  );

  if (error) {
    return json({ error: error.message }, 500);
  }

  return json({ cleanedAt: new Date().toISOString(), ...data });
});
