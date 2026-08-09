import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

type UserRole = "director" | "admin" | "teacher" | "parent" | "student";

type CreateUserBody = {
  fullName?: string;
  password?: string;
  phoneNumber?: string;
  role?: UserRole;
  roles?: UserRole[];
  studentId?: string;
};

type UpdateUserBody = {
  fullName?: string;
  isActive?: boolean;
  password?: string;
  phoneNumber?: string;
  roles?: UserRole[];
  studentId?: string | null;
  userId?: string;
};

const allowedRoles: UserRole[] = [
  "parent",
  "student",
  "teacher",
  "admin",
  "director",
];

function normalizeRoles(roles: unknown, fallbackRole?: UserRole) {
  const requestedRoles = Array.isArray(roles)
    ? roles
    : fallbackRole
      ? [fallbackRole]
      : [];

  return [...new Set(requestedRoles)].filter((role): role is UserRole =>
    allowedRoles.includes(role as UserRole),
  );
}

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
      const roles = normalizeRoles(body.roles, body.role);
      const primaryRole = roles[0];
      const studentId = body.studentId?.trim() ?? "";

      if (
        !phone ||
        fullName.length < 2 ||
        password.length === 0 ||
        roles.length === 0 ||
        !primaryRole
      ) {
        return json({ error: "The supplied user information is invalid." }, 400);
      }

      let selectedStudent: { id: string; profile_id: string | null } | null = null;
      if (roles.includes("student")) {
        if (!studentId) {
          return json({ error: "Select the student profile for this account." }, 400);
        }

        const { data: student, error: studentError } = await adminClient
          .from("students")
          .select("id, profile_id")
          .eq("id", studentId)
          .maybeSingle();

        if (studentError || !student) {
          return json({ error: "The selected student profile was not found." }, 400);
        }
        selectedStudent = student;
      }

      const { data: existingProfile, error: existingProfileError } =
        await adminClient
          .from("profiles")
          .select("id, full_name, is_active, role")
          .eq("phone_number", phone)
          .maybeSingle();

      if (existingProfileError) {
        return json({ error: existingProfileError.message }, 400);
      }

      if (existingProfile) {
        if (
          selectedStudent?.profile_id &&
          selectedStudent.profile_id !== existingProfile.id
        ) {
          return json(
            { error: "The selected student already has another login account." },
            409,
          );
        }

        const { data: existingRoles, error: existingRoleError } = await adminClient
          .from("profile_roles")
          .select("role")
          .eq("profile_id", existingProfile.id)
          .in("role", roles);

        if (existingRoleError) {
          return json({ error: existingRoleError.message }, 400);
        }

        const existingRoleNames = new Set(
          (existingRoles ?? []).map((membership) => membership.role as UserRole),
        );
        const missingRoles = roles.filter((role) => !existingRoleNames.has(role));

        if (missingRoles.length === 0) {
          return json(
            { error: "This phone number already has all selected roles." },
            409,
          );
        }

        const { error: addRoleError } = await adminClient
          .from("profile_roles")
          .insert(missingRoles.map((role) => ({
            is_active: true,
            profile_id: existingProfile.id,
            role,
          })));

        if (addRoleError) {
          return json({ error: addRoleError.message }, 400);
        }

        if (roles.includes("student") && selectedStudent) {
          const { error: linkError } = await adminClient
            .from("students")
            .update({ profile_id: existingProfile.id })
            .eq("id", selectedStudent.id);

          if (linkError) {
            await adminClient
              .from("profile_roles")
              .delete()
              .eq("profile_id", existingProfile.id)
              .in("role", missingRoles);
            return json({ error: linkError.message }, 400);
          }
        }

        const newlyActiveRole = missingRoles.find((role) => role !== "parent");
        if (existingProfile.is_active === false && newlyActiveRole) {
          const { error: activateError } = await adminClient
            .from("profiles")
            .update({ is_active: true, role: newlyActiveRole })
            .eq("id", existingProfile.id);

          if (activateError) {
            if (selectedStudent && !selectedStudent.profile_id) {
              await adminClient
                .from("students")
                .update({ profile_id: null })
                .eq("id", selectedStudent.id)
                .eq("profile_id", existingProfile.id);
            }
            await adminClient
              .from("profile_roles")
              .delete()
              .eq("profile_id", existingProfile.id)
              .in("role", missingRoles);
            return json({ error: activateError.message }, 400);
          }
        }

        return json(
          {
            id: existingProfile.id,
            message: `${missingRoles.join(", ")} role${missingRoles.length === 1 ? " was" : "s were"} added to ${existingProfile.full_name}. The existing password is unchanged.`,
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
          user_metadata: {
            full_name: fullName,
            phone_number: phone,
            role: primaryRole,
            roles,
          },
        });

      if (createError || !authData.user) {
        return json({ error: createError?.message ?? "Could not create user." }, 400);
      }

      const { error: profileError } = await adminClient.from("profiles").upsert({
        full_name: fullName,
        id: authData.user.id,
        is_active: true,
        phone_number: phone,
        role: primaryRole,
      });

      if (profileError) {
        await adminClient.auth.admin.deleteUser(authData.user.id);
        return json({ error: profileError.message }, 400);
      }


      const { error: roleError } = await adminClient.from("profile_roles").upsert(
        roles.map((role) => ({
          is_active: true,
          profile_id: authData.user.id,
          role,
        })),
      );

      if (roleError) {
        await adminClient.auth.admin.deleteUser(authData.user.id);
        return json({ error: roleError.message }, 400);
      }

      if (roles.includes("student") && selectedStudent) {
        const { error: linkError } = await adminClient
          .from("students")
          .update({ profile_id: authData.user.id })
          .eq("id", selectedStudent.id);

        if (linkError) {
          await adminClient.auth.admin.deleteUser(authData.user.id);
          return json({ error: linkError.message }, 400);
        }
      }

      return json({ id: authData.user.id, message: "User created successfully." }, 201);
    }

    if (request.method === "PATCH") {
      const body = (await request.json()) as UpdateUserBody;
      const userId = body.userId ?? "";
      const fullName = body.fullName?.trim() ?? "";
      const phone = normalizeAlgerianPhone(body.phoneNumber ?? "");
      const password = body.password;
      const isSelf = userId === user.id;
      const requestedRoles = body.roles === undefined
        ? null
        : normalizeRoles(body.roles);
      const requestedStudentId = body.studentId?.trim() || null;

      if ((!isSelf && !isManager) || !userId) {
        return json({ error: "You are not allowed to modify this user." }, 403);
      }

      if (fullName.length < 2 || !phone) {
        return json({ error: "Enter a valid name and Algerian phone number." }, 400);
      }

      if (password !== undefined && password.length === 0) {
        return json({ error: "Password cannot be empty." }, 400);
      }

      if (requestedRoles && (!isManager || isSelf || requestedRoles.length === 0)) {
        return json({ error: "Only a director or admin can change another user's roles." }, 403);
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

      const { data: targetMemberships, error: membershipReadError } =
        requestedRoles
          ? await adminClient
              .from("profile_roles")
              .select("role, is_active")
              .eq("profile_id", userId)
          : { data: null, error: null };

      if (membershipReadError) {
        return json({ error: membershipReadError.message }, 400);
      }

      let studentToLink: { id: string; profile_id: string | null } | null = null;
      if (requestedRoles?.includes("student")) {
        const { data: currentStudent } = await adminClient
          .from("students")
          .select("id, profile_id")
          .eq("profile_id", userId)
          .maybeSingle();
        const studentId = requestedStudentId ?? currentStudent?.id ?? "";

        if (!studentId) {
          return json({ error: "Select the student profile for this account." }, 400);
        }

        const { data: selectedStudent, error: selectedStudentError } =
          await adminClient
            .from("students")
            .select("id, profile_id")
            .eq("id", studentId)
            .maybeSingle();

        if (selectedStudentError || !selectedStudent) {
          return json({ error: "The selected student profile was not found." }, 400);
        }
        if (
          selectedStudent.profile_id &&
          selectedStudent.profile_id !== userId
        ) {
          return json(
            { error: "The selected student already has another login account." },
            409,
          );
        }
        studentToLink = selectedStudent;
      }

      const currentRoleIsActive = targetMemberships?.some(
        (membership) =>
          membership.role === targetProfile.role && membership.is_active === true,
      );
      const activeRequestedRole = requestedRoles?.find((role) =>
        targetMemberships?.some(
          (membership) => membership.role === role && membership.is_active === true,
        ),
      );
      const nextRole =
        requestedRoles?.includes(targetProfile.role as UserRole) &&
        currentRoleIsActive
          ? (targetProfile.role as UserRole)
          : activeRequestedRole ??
            requestedRoles?.find((role) => role !== "parent") ??
            requestedRoles?.[0] ??
            (targetProfile.role as UserRole);
      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
        userId,
        {
          ...(password !== undefined ? { password } : {}),
          phone,
          phone_confirm: true,
          user_metadata: {
            ...previousAuth.user.user_metadata,
            full_name: fullName,
            phone_number: phone,
            role: nextRole,
            ...(requestedRoles ? { roles: requestedRoles } : {}),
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
          role: nextRole,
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


      if (requestedRoles) {
        const rolesToRemove = (targetMemberships ?? [])
          .map((membership) => membership.role as UserRole)
          .filter((role) => !requestedRoles.includes(role));
        const currentRoleNames = new Set(
          (targetMemberships ?? []).map(
            (membership) => membership.role as UserRole,
          ),
        );
        const rolesToAdd = requestedRoles.filter(
          (role) => !currentRoleNames.has(role),
        );
        const { error: roleUpsertError } = rolesToAdd.length > 0
          ? await adminClient
              .from("profile_roles")
              .upsert(
                rolesToAdd.map((role) => ({
              is_active: true,
              profile_id: userId,
              role,
                })),
              )
          : { error: null };

        if (roleUpsertError) {
          return json({ error: roleUpsertError.message }, 400);
        }

        if (rolesToRemove.length > 0) {
          const { error: roleDeleteError } = await adminClient
            .from("profile_roles")
            .delete()
            .eq("profile_id", userId)
            .in("role", rolesToRemove);

          if (roleDeleteError) {
            return json({ error: roleDeleteError.message }, 400);
          }
        }

        const { error: unlinkStudentError } = await adminClient
          .from("students")
          .update({ profile_id: null })
          .eq("profile_id", userId);

        if (unlinkStudentError) {
          return json({ error: unlinkStudentError.message }, 400);
        }

        if (studentToLink) {
          const { error: linkStudentError } = await adminClient
            .from("students")
            .update({ profile_id: userId })
            .eq("id", studentToLink.id);

          if (linkStudentError) {
            return json({ error: linkStudentError.message }, 400);
          }
        }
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
