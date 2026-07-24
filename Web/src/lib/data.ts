import { supabase } from "./supabase";
import type {
  AcademicYear,
  Announcement,
  ClassRow,
  Grade,
  ModuleRow,
  Profile,
  SchoolData,
  Student,
  StudentContact,
  StudentParent,
} from "./types";

const readRows = async <T,>(
  request: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) => {
  const { data, error } = await request;

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
};

export async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, phone_number, is_active, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as Profile | null) ?? null;
}

export async function fetchSchoolData(): Promise<SchoolData> {
  const [
    profiles,
    academicYears,
    modules,
    classes,
    students,
    studentParents,
    studentContacts,
    grades,
    announcements,
  ] = await Promise.all([
    readRows<Profile>(
      supabase
        .from("profiles")
        .select("id, role, full_name, phone_number, is_active, created_at")
        .order("full_name"),
    ),
    readRows<AcademicYear>(
      supabase
        .from("academic_years")
        .select("id, name, is_active")
        .order("name", { ascending: false }),
    ),
    readRows<ModuleRow>(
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
          "id, first_name, last_name, gender, parent_id, class_id, enrollment_date, status, notes",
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
          "id, student_id, class_id, module_id, teacher_id, grade_type, score, evaluation_date, notes",
        )
        .order("evaluation_date", { ascending: false }),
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

  return {
    profiles,
    academicYears,
    modules,
    classes,
    students,
    studentParents,
    studentContacts,
    grades,
    announcements,
  };
}
