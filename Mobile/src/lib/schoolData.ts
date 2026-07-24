import { emptyData } from "../constants/school";
import { createDemoData } from "../data/demoData";
import type {
  AcademicYear,
  Announcement,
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

const readRows = async <T,>(
  request: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) => {
  const { data, error } = await request;

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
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
  const profileRows = await readRows<Profile>(
    supabase
      .from("profiles")
      .select("id, role, full_name, phone_number, is_active")
      .order("full_name"),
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
  ] = await Promise.all([
    readRows<AcademicYear>(
      supabase
        .from("academic_years")
        .select("id, name, is_active")
        .order("start_date", { ascending: false }),
    ),
    readRows<Module>(
      supabase
        .from("modules")
        .select("id, name, description, code")
        .order("name"),
    ),
    readRows<ClassRow>(
      supabase
        .from("classes")
        .select(
          "id, name, description, teacher_id, academic_year_id, capacity, current_students, is_active",
        )
        .order("name"),
    ),
    readRows<Student>(
      supabase
        .from("students")
        .select(
          "id, first_name, last_name, date_of_birth, gender, parent_id, class_id, enrollment_date, status, notes",
        )
        .order("last_name"),
    ),
    readRows<StudentParent>(
      supabase
        .from("student_parents")
        .select("student_id, parent_id, relationship, is_primary"),
    ),
    readRows<StudentContact>(
      supabase
        .from("student_contacts")
        .select("id, student_id, full_name, email, phone_number, relationship, created_by"),
    ),
    readRows<Grade>(
      supabase
        .from("grades")
        .select(
          "id, student_id, class_id, module_id, teacher_id, grade_type, score, max_score, evaluation_date, notes",
        )
        .order("evaluation_date", { ascending: false }),
    ),
    readRows<ClassSchedule>(
      supabase
        .from("class_schedules")
        .select(
          "id, class_id, day_of_week, start_time, end_time, location, notes, is_active",
        )
        .eq("is_active", true)
        .order("start_time"),
    ),
    readRows<StudentAbsence>(
      supabase
        .from("student_absences")
        .select("id, student_id, class_id, teacher_id, absence_date, notes, created_at")
        .order("absence_date", { ascending: false }),
    ),
    readRows<Announcement>(
      supabase
        .from("announcements")
        .select(
          "id, title, content, author_id, target_audience, target_class_id, is_published, published_at",
        )
        .order("published_at", { ascending: false }),
    ),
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
  };

  return currentProfile.id.startsWith("demo-")
    ? createDemoData(currentProfile)
    : schoolData;
}
