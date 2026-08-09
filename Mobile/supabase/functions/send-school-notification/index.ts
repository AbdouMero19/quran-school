import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

type UserRole = "director" | "admin" | "teacher" | "parent" | "student";

type RequestBody =
  | { announcementId?: string; type: "announcement" }
  | { absenceId?: string; type: "absence" };

type ExpoPushTicket = {
  details?: { error?: string };
  message?: string;
  status: "ok" | "error";
};

type PushMessage = {
  body: string;
  channelId: string;
  data: Record<string, string>;
  priority: "high";
  sound: "default";
  title: string;
  to: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers: corsHeaders, status });
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }

  return result;
}

function compactMessage(value: string, maxLength = 180) {
  const compact = value.replace(/\s+/g, " ").trim();
  return compact.length <= maxLength
    ? compact
    : `${compact.slice(0, maxLength - 3)}...`;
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
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Notification delivery is not configured." }, 500);
  }

  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Your session expired. Sign in again." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return json({ error: "Your session expired. Sign in again." }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: actor, error: actorError } = await adminClient
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (actorError || !actor || actor.is_active === false) {
    return json({ error: "An active profile is required." }, 403);
  }

  let body: RequestBody;

  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return json({ error: "Invalid notification request." }, 400);
  }

  const recipientIds = new Set<string>();
  let notificationTitle = "";
  let notificationBody = "";
  let notificationData: Record<string, string> = {};

  if (body.type === "announcement") {
    if (!body.announcementId) {
      return json({ error: "Announcement is required." }, 400);
    }

    const { data: announcement, error } = await adminClient
      .from("announcements")
      .select(
        "id, title, content, author_id, target_audience, target_class_id, is_published, announcement_roles(role), announcement_students(student_id)",
      )
      .eq("id", body.announcementId)
      .single();

    if (error || !announcement || announcement.is_published !== true) {
      return json({ error: "Published announcement not found." }, 404);
    }

    const actorRole = actor.role as UserRole;
    const canSend =
      actorRole === "director" ||
      actorRole === "admin" ||
      (actorRole === "teacher" && announcement.author_id === user.id);

    if (!canSend) {
      return json({ error: "You cannot notify users about this announcement." }, 403);
    }

    const addActiveRoles = async (roles: UserRole[]) => {
      const { data: memberships } = await adminClient
        .from("profile_roles")
        .select("profile_id")
        .in("role", roles)
        .eq("is_active", true);

      memberships?.forEach((membership) =>
        recipientIds.add(membership.profile_id),
      );
    };

    await addActiveRoles(["director", "admin"]);

    if (announcement.target_audience === "all") {
      await addActiveRoles(["director", "admin", "teacher", "parent", "student"]);
    } else if (announcement.target_audience === "specific_roles") {
      const roles = (announcement.announcement_roles ?? [])
        .map((target) => target.role as UserRole);
      if (roles.length > 0) {
        await addActiveRoles(roles);
      }
    } else if (announcement.target_audience === "specific_students") {
      const studentIds = (announcement.announcement_students ?? []).map(
        (target) => target.student_id,
      );

      if (studentIds.length > 0) {
        const { data: selectedStudents } = await adminClient
          .from("students")
          .select("profile_id")
          .in("id", studentIds)
          .not("profile_id", "is", null);
        const studentProfileIds = selectedStudents
          ?.map((student) => student.profile_id)
          .filter((profileId): profileId is string => Boolean(profileId)) ?? [];

        if (studentProfileIds.length > 0) {
          const { data: activeStudents } = await adminClient
            .from("profile_roles")
            .select("profile_id")
            .in("profile_id", studentProfileIds)
            .eq("role", "student")
            .eq("is_active", true);
          activeStudents?.forEach((student) =>
            recipientIds.add(student.profile_id),
          );
        }

        const { data: parentLinks } = await adminClient
          .from("student_parents")
          .select("parent_id")
          .in("student_id", studentIds);
        const parentIds = parentLinks?.map((link) => link.parent_id) ?? [];

        if (parentIds.length > 0) {
          const { data: activeParents } = await adminClient
            .from("profile_roles")
            .select("profile_id")
            .in("profile_id", parentIds)
            .eq("role", "parent")
            .eq("is_active", true);
          activeParents?.forEach((parent) =>
            recipientIds.add(parent.profile_id),
          );
        }
      }
    } else if (
      announcement.target_audience === "specific_class" &&
      announcement.target_class_id
    ) {
      const { data: students } = await adminClient
        .from("students")
        .select("id, profile_id")
        .eq("class_id", announcement.target_class_id);
      const studentIds = students?.map((student) => student.id) ?? [];
      const studentProfileIds = students
        ?.map((student) => student.profile_id)
        .filter((profileId): profileId is string => Boolean(profileId)) ?? [];

      if (studentProfileIds.length > 0) {
        const { data: activeStudents } = await adminClient
          .from("profile_roles")
          .select("profile_id")
          .in("profile_id", studentProfileIds)
          .eq("role", "student")
          .eq("is_active", true);
        activeStudents?.forEach((student) =>
          recipientIds.add(student.profile_id),
        );
      }

      if (studentIds.length > 0) {
        const { data: parentLinks } = await adminClient
          .from("student_parents")
          .select("parent_id")
          .in("student_id", studentIds);
        const parentIds = parentLinks?.map((link) => link.parent_id) ?? [];

        if (parentIds.length > 0) {
          const { data: activeParents } = await adminClient
            .from("profile_roles")
            .select("profile_id")
            .in("profile_id", parentIds)
            .eq("role", "parent")
            .eq("is_active", true);
          activeParents?.forEach((parent) =>
            recipientIds.add(parent.profile_id),
          );
        }
      }

      const { data: classRow } = await adminClient
        .from("classes")
        .select("teacher_id")
        .eq("id", announcement.target_class_id)
        .maybeSingle();

      if (classRow?.teacher_id) {
        const { data: activeTeacher } = await adminClient
          .from("profile_roles")
          .select("profile_id")
          .eq("profile_id", classRow.teacher_id)
          .eq("role", "teacher")
          .eq("is_active", true)
          .maybeSingle();

        if (activeTeacher) {
          recipientIds.add(activeTeacher.profile_id);
        }
      }
    }

    recipientIds.delete(announcement.author_id);
    notificationTitle = compactMessage(announcement.title, 80);
    notificationBody = compactMessage(announcement.content);
    notificationData = {
      announcementId: announcement.id,
      type: "announcement",
    };
  } else if (body.type === "absence") {
    if (!body.absenceId) {
      return json({ error: "Absence is required." }, 400);
    }

    const { data: absence, error } = await adminClient
      .from("student_absences")
      .select("id, student_id, class_id, teacher_id, absence_date")
      .eq("id", body.absenceId)
      .single();

    if (error || !absence) {
      return json({ error: "Absence record not found." }, 404);
    }

    const actorRole = actor.role as UserRole;
    let canSend =
      actorRole === "director" ||
      actorRole === "admin" ||
      absence.teacher_id === user.id;

    if (!canSend && actorRole === "teacher") {
      const { data: classRow } = await adminClient
        .from("classes")
        .select("teacher_id")
        .eq("id", absence.class_id)
        .maybeSingle();
      canSend = classRow?.teacher_id === user.id;
    }

    if (!canSend) {
      return json({ error: "You cannot notify parents about this absence." }, 403);
    }

    const { data: parentLinks } = await adminClient
      .from("student_parents")
      .select("parent_id")
      .eq("student_id", absence.student_id);
    const parentIds = parentLinks?.map((link) => link.parent_id) ?? [];

    if (parentIds.length > 0) {
      const { data: activeParents } = await adminClient
        .from("profile_roles")
        .select("profile_id")
        .in("profile_id", parentIds)
        .eq("role", "parent")
        .eq("is_active", true);
      activeParents?.forEach((parent) =>
        recipientIds.add(parent.profile_id),
      );
    }

    const { data: student } = await adminClient
      .from("students")
      .select("first_name, last_name")
      .eq("id", absence.student_id)
      .maybeSingle();
    const studentName = student
      ? `${student.first_name} ${student.last_name}`.trim()
      : "Your student";

    notificationTitle = "\u063a\u064a\u0627\u0628 \u0627\u0644\u0637\u0627\u0644\u0628";
    notificationBody = `\u062a\u0645 \u062a\u0633\u062c\u064a\u0644 \u063a\u064a\u0627\u0628 ${studentName} \u0628\u062a\u0627\u0631\u064a\u062e ${absence.absence_date}.`;
    notificationData = {
      absenceId: absence.id,
      studentId: absence.student_id,
      type: "absence",
    };
  } else {
    return json({ error: "Unsupported notification type." }, 400);
  }

  const userIds = [...recipientIds];

  if (userIds.length === 0) {
    return json({ recipients: 0, sent: 0 });
  }

  const { data: tokenRows, error: tokenError } = await adminClient
    .from("push_tokens")
    .select("expo_push_token")
    .in("user_id", userIds)
    .eq("is_active", true);

  if (tokenError) {
    return json({ error: tokenError.message }, 500);
  }

  const tokens = [
    ...new Set(
      (tokenRows ?? [])
        .map((row) => row.expo_push_token)
        .filter(
          (token) =>
            token.startsWith("ExpoPushToken[") ||
            token.startsWith("ExponentPushToken["),
        ),
    ),
  ];
  const invalidTokens = new Set<string>();
  let sent = 0;

  for (const tokenChunk of chunks(tokens, 100)) {
    const messages: PushMessage[] = tokenChunk.map((token) => ({
      body: notificationBody,
      channelId: "school-updates",
      data: notificationData,
      priority: "high",
      sound: "default",
      title: notificationTitle,
      to: token,
    }));
    const expoResponse = await fetch(
      "https://exp.host/--/api/v2/push/send",
      {
        body: JSON.stringify(messages),
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        method: "POST",
      },
    );

    if (!expoResponse.ok) {
      return json(
        { error: `Expo push service returned HTTP ${expoResponse.status}.` },
        502,
      );
    }

    const expoPayload = (await expoResponse.json()) as {
      data?: ExpoPushTicket[];
    };
    const tickets = expoPayload.data ?? [];

    tickets.forEach((ticket, index) => {
      if (ticket.status === "ok") {
        sent += 1;
      } else if (ticket.details?.error === "DeviceNotRegistered") {
        invalidTokens.add(tokenChunk[index]);
      }
    });
  }

  if (invalidTokens.size > 0) {
    await adminClient
      .from("push_tokens")
      .update({ is_active: false })
      .in("expo_push_token", [...invalidTokens]);
  }

  return json({
    recipients: userIds.length,
    sent,
    tokens: tokens.length,
  });
});
