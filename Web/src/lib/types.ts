export type UserRole = "director" | "admin" | "teacher" | "parent";
export type StudentStatus = "active" | "inactive" | "pending" | "graduated" | "withdrawn";
export type StudentGender = "male" | "female";
export type ParentRelationship = "father" | "mother" | "other";
export type GradeType = "quiz" | "exam" | "participation" | "assignment";
export type Audience = "all" | "parents" | "teachers" | "specific_class";

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  phone_number: string | null;
  is_active: boolean | null;
  created_at?: string | null;
};

export type AcademicYear = {
  id: string;
  name: string;
  is_active: boolean | null;
};

export type ModuleRow = {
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
  gender: StudentGender | null;
  parent_id: string;
  class_id: string | null;
  enrollment_date: string | null;
  status: StudentStatus | null;
  notes: string | null;
};

export type StudentParent = {
  student_id: string;
  parent_id: string;
  relationship: ParentRelationship | null;
  is_primary: boolean | null;
};

export type StudentContact = {
  id: string;
  student_id: string;
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
  relationship: ParentRelationship;
  created_by: string | null;
};

export type Grade = {
  id: string;
  student_id: string;
  class_id: string;
  module_id: string;
  teacher_id: string;
  grade_type: GradeType;
  score: string;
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

export type SchoolData = {
  profiles: Profile[];
  academicYears: AcademicYear[];
  modules: ModuleRow[];
  classes: ClassRow[];
  students: Student[];
  studentParents: StudentParent[];
  studentContacts: StudentContact[];
  grades: Grade[];
  announcements: Announcement[];
};
