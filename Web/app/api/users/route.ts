import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

import { canCreateRole } from "@/lib/school";
import type { UserRole } from "@/lib/types";

const normalizeSupabaseUrl = (url: string) =>
  url.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

type CreateUserBody = {
  email?: string;
  fullName?: string;
  password?: string;
  phoneNumber?: string;
  role?: UserRole;
};

const validRoles: UserRole[] = ["director", "admin", "teacher", "parent"];

export async function POST(request: NextRequest) {
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json(
      { error: "Missing Supabase public configuration." },
      { status: 500 },
    );
  }

  if (!serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          "User creation needs SUPABASE_SERVICE_ROLE_KEY in Web/.env.local because Supabase Auth admin APIs are server-only.",
      },
      { status: 500 },
    );
  }

  const authHeader = request.headers.get("authorization");
  const accessToken = authHeader?.replace(/^Bearer\s+/i, "");

  if (!accessToken) {
    return NextResponse.json({ error: "Missing access token." }, { status: 401 });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser(accessToken);

  if (authError || !user) {
    return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  }

  const { data: actorProfile, error: profileError } = await userClient
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !actorProfile) {
    return NextResponse.json(
      { error: profileError?.message ?? "No profile found for current user." },
      { status: 403 },
    );
  }

  const body = (await request.json()) as CreateUserBody;
  const role = body.role;
  const email = body.email?.trim().toLowerCase();
  const fullName = body.fullName?.trim();
  const password = body.password;
  const phoneNumber = body.phoneNumber?.trim() || null;

  if (!email || !fullName || !password || !role || !validRoles.includes(role)) {
    return NextResponse.json(
      { error: "Email, full name, password, and role are required." },
      { status: 400 },
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 },
    );
  }

  const actorRole = actorProfile.role as UserRole;
  if (!canCreateRole(actorRole, role)) {
    return NextResponse.json(
      { error: "You are not allowed to create this user role." },
      { status: 403 },
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: created, error: createError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role,
      },
    });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Could not create auth user." },
      { status: 400 },
    );
  }

  const { error: profileUpsertError } = await adminClient
    .from("profiles")
    .upsert(
      {
        id: created.user.id,
        role,
        full_name: fullName,
        phone_number: phoneNumber,
        is_active: true,
      },
      { onConflict: "id" },
    );

  if (profileUpsertError) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return NextResponse.json(
      { error: profileUpsertError.message },
      { status: 400 },
    );
  }

  return NextResponse.json({
    user: {
      id: created.user.id,
      email,
      role,
      full_name: fullName,
      phone_number: phoneNumber,
      is_active: true,
    },
  });
}
