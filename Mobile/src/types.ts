export type UserRole = "director" | "admin" | "teacher" | "parent";
export type StudentStatus = "active" | "inactive" | "pending" | "graduated" | "withdrawn";
export type StudentGender = "male" | "female";
export type ParentRelationship = "father" | "mother" | "other";
export type GradeType = "quiz" | "exam" | "participation" | "assignment";
export type Audience = "all" | "parents" | "teachers" | "specific_class";
export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type TabKey =
  | "overview"
  | "users"
  | "students"
  | "children"
  | "classes"
  | "schedule"
  | "grades"
  | "absences"
  | "announcements"
  | "stats"
  | "profile";

export type ScreenNavigationTarget =
  | {
      classId: string;
      tab: "students" | "announcements";
    }
  | {
      classId?: string;
      studentId?: string;
      tab: "grades" | "absences";
    };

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
  module_id: string | null;
  teacher_id: string;
  grade_type: GradeType;
  score: string;
  max_score: number | null;
  evaluation_date: string | null;
  notes: string | null;
};

export type ClassSchedule = {
  id: string;
  class_id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  location: string | null;
  notes: string | null;
  is_active: boolean | null;
};

export type StudentAbsence = {
  id: string;
  student_id: string;
  class_id: string;
  teacher_id: string;
  absence_date: string;
  notes: string | null;
  created_at: string | null;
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

export type AnnouncementRead = {
  announcement_id: string;
  user_id: string;
  first_seen_at: string;
};

export type AbsenceRead = {
  absence_id: string;
  parent_id: string;
  first_seen_at: string;
};

export type AppData = {
  profiles: Profile[];
  academicYears: AcademicYear[];
  modules: Module[];
  classes: ClassRow[];
  students: Student[];
  studentParents: StudentParent[];
  studentContacts: StudentContact[];
  grades: Grade[];
  schedules: ClassSchedule[];
  absences: StudentAbsence[];
  announcements: Announcement[];
  announcementReads: AnnouncementRead[];
  absenceReads: AbsenceRead[];
};

export type Choice = {
  label: string;
  value: string;
  detail?: string;
};
