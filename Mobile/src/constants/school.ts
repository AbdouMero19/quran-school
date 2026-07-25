import type {
  AppData,
  Audience,
  DayOfWeek,
  GradeType,
  ParentRelationship,
  UserRole,
} from "../types";

export const schoolName = "مدرسة الفضيل الورثيلاني";

export const emptyData: AppData = {
  profiles: [],
  academicYears: [],
  modules: [],
  classes: [],
  students: [],
  studentParents: [],
  studentContacts: [],
  grades: [],
  schedules: [],
  absences: [],
  announcements: [],
  announcementReads: [],
  absenceReads: [],
};

export const gradeTypes: GradeType[] = [
  "quiz",
  "exam",
  "participation",
  "assignment",
];

export const audiences: Audience[] = ["all", "parents", "teachers", "specific_class"];

export const daysOfWeek: DayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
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
