import { emptyData } from "../constants/school";
import { createDemoData } from "../data/demoData";
import type {
  AbsenceRead,
  Announcement,
  AnnouncementRead,
  AppData,
  ClassSchedule,
  ClassRow,
  Grade,
  GradingType,
  Profile,
  ProfileRoleMembership,
  StudentAbsence,
  Student,
  StudentContact,
  StudentMedicalInformation,
  StudentParent,
} from "../types";
import { canManageSchool } from "../utils/school";
import { supabase } from "./supabase";

type RawAnnouncement = Omit<Announcement, "target_roles" | "target_student_ids"> & {
  announcement_roles: Array<{ role: ProfileRoleMembership["role"] }> | null;
  announcement_students: Array<{ student_id: string }> | null;
};

export { emptyData };

const fetchBatchSize = 1000;

const readAllRows = async <T,>(
  createRequest: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) => {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await createRequest(
      from,
      from + fetchBatchSize - 1,
    );

    if (error) {
      throw new Error(error.message);
    }

    const batch = data ?? [];
    rows.push(...batch);

    if (batch.length < fetchBatchSize) {
      return rows;
    }

    from += fetchBatchSize;
  }
};

export async function fetchUserProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, phone_number, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  const memberships = await fetchUserRoleMemberships();

  return {
    ...(data as Profile),
    role_memberships: memberships,
    roles: memberships.map((membership) => membership.role),
  };
}

export async function fetchUserRoleMemberships() {
  const { data, error } = await supabase.rpc("get_my_profile_roles");

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as Array<{
    assigned_role: ProfileRoleMembership["role"];
    is_active: boolean;
  }>).map((row) => ({
    is_active: row.is_active,
    role: row.assigned_role,
  }));
}

export async function selectCurrentUserRole(role: ProfileRoleMembership["role"]) {
  const { error } = await supabase.rpc("select_current_user_role", {
    target_role: role,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchSchoolData(currentProfile: Profile): Promise<AppData> {
  const isAdminLike = canManageSchool(currentProfile.role);
  const rawProfileRows = await readAllRows<Profile>((from, to) =>
    supabase
      .from("profiles")
      .select("id, role, full_name, phone_number, is_active")
      .order("full_name")
      .order("id")
      .range(from, to),
  ).catch(() => (isAdminLike ? [] : [currentProfile]));

  const roleMembershipRows = await readAllRows<{
    profile_id: string;
    role: ProfileRoleMembership["role"];
    is_active: boolean;
  }>((from, to) =>
    supabase
      .from("profile_roles")
      .select("profile_id, role, is_active")
      .order("profile_id")
      .order("role")
      .range(from, to),
  ).catch(() => []);

  const profileRows = rawProfileRows.map((profileRow) => {
    const memberships = roleMembershipRows
      .filter((membership) => membership.profile_id === profileRow.id)
      .map(({ is_active, role }) => ({ is_active, role }));

    if (profileRow.id === currentProfile.id && memberships.length === 0) {
      return currentProfile;
    }

    return {
      ...profileRow,
      role_memberships: memberships,
      roles:
        memberships.length > 0
          ? memberships.map((membership) => membership.role)
          : [profileRow.role],
    };
  });

  const [
    classes,
    students,
    studentParents,
    studentContacts,
    studentMedicalInformation,
    grades,
    gradingTypes,
    schedules,
    absences,
    rawAnnouncements,
    announcementReads,
    absenceReads,
  ] = await Promise.all([
    readAllRows<ClassRow>((from, to) =>
      supabase
        .from("classes")
        .select(
          "id, name, description, teacher_id, capacity, current_students, is_active",
        )
        .order("name")
        .order("id")
        .range(from, to),
    ),
    readAllRows<Student>((from, to) =>
      supabase
        .from("students")
        .select(
          "id, profile_id, first_name, last_name, date_of_birth, gender, government_school_level, orphan_status, parents_marital_status, address, parent_id, class_id, enrollment_date, status, notes",
        )
        .order("last_name")
        .order("id")
        .range(from, to),
    ),
    readAllRows<StudentParent>((from, to) =>
      supabase
        .from("student_parents")
        .select("student_id, parent_id, relationship, is_primary")
        .order("student_id")
        .order("parent_id")
        .range(from, to),
    ),
    readAllRows<StudentContact>((from, to) =>
      supabase
        .from("student_contacts")
        .select("id, student_id, full_name, phone_number, relationship, is_primary, created_by")
        .order("id")
        .range(from, to),
    ),
    readAllRows<StudentMedicalInformation>((from, to) =>
      supabase
        .from("student_medical_information")
        .select(
          "student_id, no_medical_information, allergies, chronic_conditions, regular_medication, support_needs, emergency_instructions, updated_at",
        )
        .order("student_id")
        .range(from, to),
    ),
    readAllRows<Grade>((from, to) =>
      supabase
        .from("grades")
        .select(
          "id, student_id, class_id, teacher_id, grade_type, score, evaluation_date, notes",
        )
        .order("evaluation_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    readAllRows<GradingType>((from, to) =>
      supabase
        .from("grading_types")
        .select("id, name_en, name_ar, is_active, display_order, created_by")
        .order("display_order")
        .order("name_en")
        .range(from, to),
    ),
    readAllRows<ClassSchedule>((from, to) =>
      supabase
        .from("class_schedules")
        .select(
          "id, class_id, day_of_week, start_time, end_time, location, notes, is_active",
        )
        .eq("is_active", true)
        .order("start_time")
        .order("id")
        .range(from, to),
    ),
    readAllRows<StudentAbsence>((from, to) =>
      supabase
        .from("student_absences")
        .select("id, student_id, class_id, teacher_id, absence_date, notes, created_at")
        .order("absence_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    readAllRows<RawAnnouncement>((from, to) =>
      supabase
        .from("announcements")
        .select(
          "id, title, content, author_id, target_audience, target_class_id, is_published, published_at, announcement_roles(role), announcement_students(student_id)",
        )
        .order("published_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    readAllRows<AnnouncementRead>((from, to) =>
      supabase
        .from("announcement_reads")
        .select("announcement_id, user_id, first_seen_at")
        .eq("user_id", currentProfile.id)
        .order("first_seen_at", { ascending: false })
        .range(from, to),
    ).catch(() => []),
    currentProfile.role === "parent"
      ? readAllRows<AbsenceRead>((from, to) =>
          supabase
            .from("absence_reads")
            .select("absence_id, parent_id, first_seen_at")
            .eq("parent_id", currentProfile.id)
            .order("first_seen_at", { ascending: false })
            .range(from, to),
        ).catch(() => [])
      : Promise.resolve([] as AbsenceRead[]),
  ]);

  const announcements: Announcement[] = rawAnnouncements.map(
    ({ announcement_roles, announcement_students, ...announcement }) => ({
      ...announcement,
      target_roles: (announcement_roles ?? []).map((target) => target.role),
      target_student_ids: (announcement_students ?? []).map(
        (target) => target.student_id,
      ),
    }),
  );

  const schoolData = {
    profiles: profileRows,
    classes,
    students,
    studentParents,
    studentContacts,
    studentMedicalInformation,
    grades,
    gradingTypes,
    schedules,
    absences,
    announcements,
    announcementReads,
    absenceReads,
  };

  return currentProfile.id.startsWith("demo-")
    ? createDemoData(currentProfile)
    : schoolData;
}
