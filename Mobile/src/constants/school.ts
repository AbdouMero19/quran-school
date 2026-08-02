import type {
  AppData,
  Audience,
  DayOfWeek,
  GovernmentSchoolLevel,
  GradeType,
  OrphanStatus,
  ParentRelationship,
  ParentsMaritalStatus,
  UserRole,
} from "../types";

export const schoolName = "مدرسة الفضيل الورثيلاني";

export const emptyData: AppData = {
  profiles: [],
  classes: [],
  students: [],
  studentParents: [],
  studentContacts: [],
  studentMedicalInformation: [],
  grades: [],
  schedules: [],
  absences: [],
  announcements: [],
  announcementReads: [],
  absenceReads: [],
};

export const governmentSchoolLevels: GovernmentSchoolLevel[] = [
  "primary",
  "secondary",
  "high_school",
  "college",
  "other",
];

export const governmentSchoolLevelLabels: Record<GovernmentSchoolLevel, string> = {
  primary: "Primary school",
  secondary: "Middle school",
  high_school: "High school",
  college: "College",
  other: "Other level",
};

export const orphanStatuses: OrphanStatus[] = [
  "not_orphaned",
  "father_deceased",
  "mother_deceased",
  "both_deceased",
];

export const parentsMaritalStatuses: ParentsMaritalStatus[] = [
  "not_provided",
  "together",
  "divorced",
  "separated",
  "other",
];

export const parentsMaritalStatusLabels: Record<ParentsMaritalStatus, string> = {
  not_provided: "Not provided",
  together: "Parents together",
  divorced: "Divorced",
  separated: "Separated",
  other: "Other family situation",
};

export const gradeTypes: GradeType[] = [
  "participation",
  "attendance",
  "memorization",
  "discipline",
  "exam",
];

export const gradeScorePresets = [
  "Excellent",
  "Very Good",
  "Good",
  "Satisfactory",
  "Needs Improvement",
] as const;

export const audiences: Audience[] = ["all", "parents", "teachers", "specific_class"];

export const daysOfWeek: DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

export const roleLabels: Record<UserRole, string> = {
  director: "Director",
  admin: "Admin",
  teacher: "Teacher",
  parent: "Parent",
};

export const parentRelationships: ParentRelationship[] = [
  "father",
  "mother",
  "other",
];

export const parentRelationshipLabels: Record<ParentRelationship, string> = {
  father: "Father",
  mother: "Mother",
  other: "Other legal guardian",
};

export function normalizeParentRelationship(
  value: string | null | undefined,
): ParentRelationship {
  return parentRelationships.includes(value as ParentRelationship)
    ? (value as ParentRelationship)
    : "other";
}
