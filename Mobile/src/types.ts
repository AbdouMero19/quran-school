export type UserRole = "director" | "admin" | "teacher" | "parent";
export type StudentStatus = "active" | "inactive" | "graduated" | "withdrawn";
export type StudentGender = "male" | "female";
export type GradeType = "quiz" | "exam" | "participation" | "assignment";
export type Audience = "all" | "parents" | "teachers" | "specific_class";

export type TabKey =
  | "overview"
  | "students"
  | "children"
  | "classes"
  | "modules"
  | "grades"
  | "announcements";

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  phone_number: string | null;
  is_active: boolean | null;
};

export type AcademicYear = {
  id: string;
  name: string;
  is_active: boolean | null;
};

export type Module = {
  id: string;
  name: string;
  description: string | null;
  code: string;
};

export type ClassRow = {
  id: string;
  name: string;
  description: string | null;
  teacher_id: string | null;
  academic_year_id: string | null;
  capacity: number | null;
  current_students: number | null;
  is_active: boolean | null;
};

export type Student = {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: StudentGender | null;
  parent_id: string;
  class_id: string | null;
  enrollment_date: string | null;
  status: StudentStatus | null;
  notes: string | null;
};

export type Grade = {
  id: string;
  student_id: string;
  class_id: string;
  module_id: string;
  teacher_id: string;
  grade_type: GradeType;
  score: string;
  max_score: number | null;
  evaluation_date: string | null;
  notes: string | null;
};

export type Announcement = {
  id: string;
  title: string;
  content: string;
  author_id: string;
  target_audience: Audience;
  target_class_id: string | null;
  is_published: boolean | null;
  published_at: string | null;
};

export type AppData = {
  profiles: Profile[];
  academicYears: AcademicYear[];
  modules: Module[];
  classes: ClassRow[];
  students: Student[];
  grades: Grade[];
  announcements: Announcement[];
};

export type Choice = {
  label: string;
  value: string;
  detail?: string;
};
