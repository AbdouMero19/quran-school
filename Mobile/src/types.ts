export type UserRole = "director" | "admin" | "teacher" | "parent" | "student";
export type StudentStatus = "active" | "inactive" | "pending" | "graduated" | "withdrawn";
export type StudentGender = "male" | "female";
export type GovernmentSchoolLevel =
  | "primary"
  | "secondary"
  | "high_school"
  | "college"
  | "other";
export type OrphanStatus =
  | "not_orphaned"
  | "father_deceased"
  | "mother_deceased"
  | "both_deceased";
export type ParentsMaritalStatus =
  | "together"
  | "divorced"
  | "separated"
  | "other"
  | "not_provided";
export type ParentRelationship = "father" | "mother" | "other";
export type GradeType = string;
export type Audience =
  | "all"
  | "specific_roles"
  | "specific_class"
  | "specific_students";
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
  | "classes"
  | "schedule"
  | "grades"
  | "attendance"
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
    }
  | {
      createRole?: UserRole;
      tab: "users";
    };

export type Profile = {
  id: string;
  role: UserRole;
  roles?: UserRole[];
  role_memberships?: ProfileRoleMembership[];
  full_name: string;
  phone_number: string | null;
  is_active: boolean | null;
};

export type ProfileRoleMembership = {
  role: UserRole;
  is_active: boolean;
};

export type ClassRow = {
  id: string;
  name: string;
  description: string | null;
  teacher_id: string | null;
  capacity: number | null;
  current_students: number | null;
  is_active: boolean | null;
};

export type Student = {
  id: string;
  profile_id?: string | null;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: StudentGender | null;
  government_school_level: GovernmentSchoolLevel | null;
  orphan_status: OrphanStatus | null;
  parents_marital_status: ParentsMaritalStatus | null;
  address: string | null;
  parent_id: string | null;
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
  phone_number: string;
  relationship: ParentRelationship;
  is_primary: boolean | null;
  created_by: string | null;
};

export type StudentMedicalInformation = {
  student_id: string;
  no_medical_information: boolean;
  allergies: string | null;
  chronic_conditions: string | null;
  regular_medication: string | null;
  support_needs: string | null;
  emergency_instructions: string | null;
  updated_at: string | null;
};

export type Grade = {
  id: string;
  student_id: string;
  class_id: string;
  teacher_id: string;
  grade_type: GradeType;
  score: string;
  evaluation_date: string | null;
  notes: string | null;
};

export type GradingType = {
  id: string;
  name_en: string;
  name_ar: string | null;
  is_active: boolean;
  display_order: number;
  created_by: string | null;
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
  target_roles: UserRole[];
  target_student_ids: string[];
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
  classes: ClassRow[];
  students: Student[];
  studentParents: StudentParent[];
  studentContacts: StudentContact[];
  studentMedicalInformation: StudentMedicalInformation[];
  grades: Grade[];
  gradingTypes: GradingType[];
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
