import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers: corsHeaders, status });
}

function normalizeAlgerianPhone(value: string) {
  const compact = value.trim().replace(/[\s().-]/g, "");

  if (/^\+213\d{9}$/.test(compact)) return compact;
  if (/^0\d{9}$/.test(compact)) return `+213${compact.slice(1)}`;
  if (/^213\d{9}$/.test(compact)) return `+${compact}`;
  return null;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Parent registration is not configured." }, 500);
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      password?: string;
      phoneNumber?: string;
    };
    const fullName = body.fullName?.trim() ?? "";
    const password = body.password ?? "";
    const phone = normalizeAlgerianPhone(body.phoneNumber ?? "");

    if (fullName.length < 2 || password.length === 0 || !phone) {
      return json({ error: "Enter a valid name, phone number, and password." }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: existingProfile, error: existingProfileError } =
      await adminClient
        .from("profiles")
        .select("id")
        .eq("phone_number", phone)
        .maybeSingle();

    if (existingProfileError) {
      return json({ error: existingProfileError.message }, 400);
    }

    if (existingProfile) {
      const { data: existingParentRole, error: existingRoleError } =
        await adminClient
          .from("profile_roles")
          .select("is_active")
          .eq("profile_id", existingProfile.id)
          .eq("role", "parent")
          .maybeSingle();

      if (existingRoleError) {
        return json({ error: existingRoleError.message }, 400);
      }

      if (existingParentRole) {
        return json(
          {
            error: existingParentRole.is_active
              ? "This phone number already has a parent role."
              : "The parent role for this phone number is already awaiting approval.",
          },
          409,
        );
      }

      const passwordClient = createClient(supabaseUrl, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error: passwordError } = await passwordClient.auth.signInWithPassword({
        password,
        phone,
      });

      if (passwordError) {
        return json(
          { error: "This phone number already has an account. Enter its existing password." },
          401,
        );
      }

      const { error: roleError } = await adminClient.from("profile_roles").insert({
        is_active: false,
        profile_id: existingProfile.id,
        role: "parent",
      });

      if (roleError) {
        return json({ error: roleError.message }, 400);
      }

      return json({ id: existingProfile.id, roleAdded: true }, 201);
    }

    const { data: authData, error: createError } =
      await adminClient.auth.admin.createUser({
        phone,
        phone_confirm: true,
        password,
        user_metadata: {
          full_name: fullName,
          phone_number: phone,
          role: "parent",
        },
      });

    if (createError || !authData.user) {
      return json({ error: createError?.message ?? "Could not create account." }, 400);
    }

    const { error: profileError } = await adminClient.from("profiles").upsert({
      full_name: fullName,
      id: authData.user.id,
      is_active: false,
      phone_number: phone,
      role: "parent",
    });

    if (profileError) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json({ error: profileError.message }, 400);
    }

    const { error: roleError } = await adminClient.from("profile_roles").upsert({
      is_active: false,
      profile_id: authData.user.id,
      role: "parent",
    });

    if (roleError) {
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return json({ error: roleError.message }, 400);
    }

    return json({ id: authData.user.id }, 201);
  } catch {
    return json({ error: "The parent registration could not be processed." }, 400);
  }
});
