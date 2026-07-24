import type { AppData, Audience, DayOfWeek, GradeType, UserRole } from "../types";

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
