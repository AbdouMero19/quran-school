import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

type UserRole = "director" | "admin" | "teacher" | "parent";

type CreateUserBody = {
  email?: string;
  fullName?: string;
  password?: string;
  phoneNumber?: string;
  role?: UserRole;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers: corsHeaders, status });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "User management is not configured." }, 500);
  }

  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Your session expired. Sign in again." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return json({ error: "Your session expired. Sign in again." }, 401);
  }

  const { data: actor, error: actorError } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (
    actorError ||
    (actor?.role !== "director" && actor?.role !== "admin")
  ) {
    return json({ error: "You are not allowed to manage users." }, 403);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    if (request.method === "POST") {
      const body = (await request.json()) as CreateUserBody;
      const email = body.email?.trim().toLowerCase() ?? "";
      const fullName = body.fullName?.trim() ?? "";
      const password = body.password ?? "";
      const role = body.role;
      const allowedRoles = ["director", "admin", "teacher", "parent"];

      if (
        !email.includes("@") ||
        fullName.length < 2 ||
        password.length < 6 ||
        !role ||
        !allowedRoles.includes(role)
      ) {
        return json({ error: "The supplied user information is invalid." }, 400);
      }

      const { data: authData, error: createError } =
        await adminClient.auth.admin.createUser({
          email,
          email_confirm: true,
          password,
          user_metadata: { full_name: fullName, role },
        });

      if (createError || !authData.user) {
        return json({ error: createError?.message ?? "Could not create user." }, 400);
      }

      const { error: profileError } = await adminClient.from("profiles").upsert({
        full_name: fullName,
        id: authData.user.id,
        is_active: true,
        phone_number: body.phoneNumber?.trim() || null,
        role,
      });

      if (profileError) {
        await adminClient.auth.admin.deleteUser(authData.user.id);
        return json({ error: profileError.message }, 400);
      }

      return json({ id: authData.user.id }, 201);
    }

    if (request.method === "DELETE") {
      const { userId } = (await request.json()) as { userId?: string };

      if (!userId || userId === user.id) {
        return json(
          { error: userId ? "You cannot delete your own account." : "User is required." },
          400,
        );
      }

      const { error } = await adminClient.auth.admin.deleteUser(userId);
      return error
        ? json({ error: error.message }, 400)
        : json({ success: true });
    }

    return json({ error: "Method not allowed." }, 405);
  } catch {
    return json({ error: "The user management request could not be processed." }, 400);
  }
});
