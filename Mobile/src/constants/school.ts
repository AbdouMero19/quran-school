import type { AppData, Audience, GradeType, UserRole } from "../types";

export const emptyData: AppData = {
  profiles: [],
  academicYears: [],
  modules: [],
  classes: [],
  students: [],
  grades: [],
  announcements: [],
};

export const gradeTypes: GradeType[] = [
  "quiz",
  "exam",
  "participation",
  "assignment",
];

export const audiences: Audience[] = ["all", "parents", "teachers", "specific_class"];

export const roleLabels: Record<UserRole, string> = {
  director: "Director",
  admin: "Admin",
  teacher: "Teacher",
  parent: "Parent",
};
