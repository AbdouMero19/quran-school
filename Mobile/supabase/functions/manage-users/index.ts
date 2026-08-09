import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

type UserRole = "director" | "admin" | "teacher" | "parent";

type CreateUserBody = {
  fullName?: string;
  password?: string;
  phoneNumber?: string;
  role?: UserRole;
};

type UpdateUserBody = {
  fullName?: string;
  isActive?: boolean;
  phoneNumber?: string;
  userId?: string;
};

function normalizeAlgerianPhone(value: string) {
  const compact = value.trim().replace(/[\s().-]/g, "");

  if (/^\+213\d{9}$/.test(compact)) return compact;
  if (/^0\d{9}$/.test(compact)) return `+213${compact.slice(1)}`;
  if (/^213\d{9}$/.test(compact)) return `+${compact}`;
  return null;
}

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

  if (actorError || !actor) {
    return json({ error: "Your profile could not be verified." }, 403);
  }

  const isManager = actor.role === "director" || actor.role === "admin";

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    if (request.method === "POST") {
      if (!isManager) {
        return json({ error: "You are not allowed to manage users." }, 403);
      }

      const body = (await request.json()) as CreateUserBody;
      const fullName = body.fullName?.trim() ?? "";
      const password = body.password ?? "";
      const phone = normalizeAlgerianPhone(body.phoneNumber ?? "");
      const role = body.role;
      const allowedRoles = ["director", "admin", "teacher", "parent"];

      if (
        !phone ||
        fullName.length < 2 ||
        password.length === 0 ||
        !role ||
        !allowedRoles.includes(role)
      ) {
        return json({ error: "The supplied user information is invalid." }, 400);
      }

      const { data: existingProfile, error: existingProfileError } =
        await adminClient
          .from("profiles")
          .select("id, full_name")
          .eq("phone_number", phone)
          .maybeSingle();

      if (existingProfileError) {
        return json({ error: existingProfileError.message }, 400);
      }

      if (existingProfile) {
        const { data: existingRole, error: existingRoleError } = await adminClient
          .from("profile_roles")
          .select("profile_id")
          .eq("profile_id", existingProfile.id)
          .eq("role", role)
          .maybeSingle();

        if (existingRoleError) {
          return json({ error: existingRoleError.message }, 400);
        }

        if (existingRole) {
          return json(
            { error: "This phone number already has the selected role." },
            409,
          );
        }

        const { error: addRoleError } = await adminClient
          .from("profile_roles")
          .insert({
            is_active: true,
            profile_id: existingProfile.id,
            role,
          });

        if (addRoleError) {
          return json({ error: addRoleError.message }, 400);
        }

        return json(
          {
            id: existingProfile.id,
            message: `The ${role} role was added to ${existingProfile.full_name}. The existing password is unchanged.`,
            roleAdded: true,
          },
          200,
        );
      }

      const { data: authData, error: createError } =
        await adminClient.auth.admin.createUser({
          phone,
          phone_confirm: true,
          password,
          user_metadata: { full_name: fullName, phone_number: phone, role },
        });

      if (createError || !authData.user) {
        return json({ error: createError?.message ?? "Could not create user." }, 400);
      }

      const { error: profileError } = await adminClient.from("profiles").upsert({
        full_name: fullName,
        id: authData.user.id,
        is_active: true,
        phone_number: phone,
        role,
      });

      if (profileError) {
        await adminClient.auth.admin.deleteUser(authData.user.id);
        return json({ error: profileError.message }, 400);
      }


      const { error: roleError } = await adminClient.from("profile_roles").upsert({
        is_active: true,
        profile_id: authData.user.id,
        role,
      });

      if (roleError) {
        await adminClient.auth.admin.deleteUser(authData.user.id);
        return json({ error: roleError.message }, 400);
      }

      return json({ id: authData.user.id, message: "User created successfully." }, 201);
    }

    if (request.method === "PATCH") {
      const body = (await request.json()) as UpdateUserBody;
      const userId = body.userId ?? "";
      const fullName = body.fullName?.trim() ?? "";
      const phone = normalizeAlgerianPhone(body.phoneNumber ?? "");
      const isSelf = userId === user.id;

      if ((!isSelf && !isManager) || !userId) {
        return json({ error: "You are not allowed to modify this user." }, 403);
      }

      if (fullName.length < 2 || !phone) {
        return json({ error: "Enter a valid name and Algerian phone number." }, 400);
      }

      const { data: targetProfile, error: targetProfileError } = await adminClient
        .from("profiles")
        .select("role, is_active")
        .eq("id", userId)
        .single();
      const { data: previousAuth, error: previousAuthError } =
        await adminClient.auth.admin.getUserById(userId);

      if (targetProfileError || !targetProfile || previousAuthError || !previousAuth.user) {
        return json({ error: "User account was not found." }, 404);
      }

      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
        userId,
        {
          phone,
          phone_confirm: true,
          user_metadata: {
            ...previousAuth.user.user_metadata,
            full_name: fullName,
            phone_number: phone,
          },
        },
      );

      if (authUpdateError) {
        return json({ error: authUpdateError.message }, 400);
      }

      const nextIsActive = isManager && !isSelf && typeof body.isActive === "boolean"
        ? body.isActive
        : targetProfile.is_active;
      const { error: profileUpdateError } = await adminClient
        .from("profiles")
        .update({
          full_name: fullName,
          is_active: nextIsActive,
          phone_number: phone,
        })
        .eq("id", userId);

      if (profileUpdateError) {
        const previousPhone = previousAuth.user.phone;
        if (previousPhone) {
          await adminClient.auth.admin.updateUserById(userId, {
            phone: previousPhone,
            phone_confirm: true,
          });
        }
        return json({ error: profileUpdateError.message }, 400);
      }

      return json({ success: true });
    }

    if (request.method === "DELETE") {
      if (!isManager) {
        return json({ error: "You are not allowed to manage users." }, 403);
      }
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
