import type { AppData, Student, UserRole } from "../types";

export const isStaff = (role: UserRole) =>
  role === "director" || role === "admin" || role === "teacher";

export const canManageSchool = (role: UserRole) =>
  role === "director" || role === "admin";

export const canCreateRole = (actorRole: UserRole, targetRole: UserRole) => {
  if (actorRole === "director") {
    return targetRole === "admin" || targetRole === "teacher" || targetRole === "parent";
  }

  return actorRole === "admin" && targetRole === "parent";
};

export const formatDate = (value: string | null) => {
  if (!value) {
    return "No date";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const titleCase = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const studentName = (student: Student) =>
  `${student.first_name} ${student.last_name}`.trim();

export const className = (data: AppData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.classes.find((classRow) => classRow.id === id)?.name ?? "Class";
};

export const academicYearName = (data: AppData, id: string | null) => {
  if (!id) {
    return "No academic year";
  }

  return data.academicYears.find((year) => year.id === id)?.name ?? "Academic year";
};

export const profileName = (data: AppData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.profiles.find((person) => person.id === id)?.full_name ?? "Profile";
};
