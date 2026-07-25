import { emptyData } from "../constants/school";
import { createDemoData } from "../data/demoData";
import type {
  AcademicYear,
  AbsenceRead,
  Announcement,
  AnnouncementRead,
  AppData,
  ClassSchedule,
  ClassRow,
  Grade,
  Module,
  Profile,
  StudentAbsence,
  Student,
  StudentContact,
  StudentParent,
} from "../types";
import { canManageSchool } from "../utils/school";
import { supabase } from "./supabase";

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

  return (data as Profile | null) ?? null;
}

export async function fetchSchoolData(currentProfile: Profile): Promise<AppData> {
  const isAdminLike = canManageSchool(currentProfile.role);
  const profileRows = await readAllRows<Profile>((from, to) =>
    supabase
      .from("profiles")
      .select("id, role, full_name, phone_number, is_active")
      .order("full_name")
      .order("id")
      .range(from, to),
  ).catch(() => (isAdminLike ? [] : [currentProfile]));

  const [
    academicYears,
    modules,
    classes,
    students,
    studentParents,
    studentContacts,
    grades,
    schedules,
    absences,
    announcements,
    announcementReads,
    absenceReads,
  ] = await Promise.all([
    readAllRows<AcademicYear>((from, to) =>
      supabase
        .from("academic_years")
        .select("id, name, is_active")
        .order("start_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    readAllRows<Module>((from, to) =>
      supabase
        .from("modules")
        .select("id, name, description, code")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    readAllRows<ClassRow>((from, to) =>
      supabase
        .from("classes")
        .select(
          "id, name, description, teacher_id, academic_year_id, capacity, current_students, is_active",
        )
        .order("name")
        .order("id")
        .range(from, to),
    ),
    readAllRows<Student>((from, to) =>
      supabase
        .from("students")
        .select(
          "id, first_name, last_name, date_of_birth, gender, parent_id, class_id, enrollment_date, status, notes",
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
        .select("id, student_id, full_name, email, phone_number, relationship, created_by")
        .order("id")
        .range(from, to),
    ),
    readAllRows<Grade>((from, to) =>
      supabase
        .from("grades")
        .select(
          "id, student_id, class_id, module_id, teacher_id, grade_type, score, max_score, evaluation_date, notes",
        )
        .order("evaluation_date", { ascending: false })
        .order("id")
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
    readAllRows<Announcement>((from, to) =>
      supabase
        .from("announcements")
        .select(
          "id, title, content, author_id, target_audience, target_class_id, is_published, published_at",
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

  const schoolData = {
    profiles: profileRows,
    academicYears,
    modules,
    classes,
    students,
    studentParents,
    studentContacts,
    grades,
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
