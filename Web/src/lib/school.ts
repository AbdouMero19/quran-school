import type { SchoolData, Student, UserRole } from "./types";

export const roleLabels: Record<UserRole, string> = {
  director: "Director",
  admin: "Admin",
  teacher: "Teacher",
  parent: "Parent",
};

export const canAccessAdminWeb = (role: UserRole) =>
  role === "director" || role === "admin";

export const canCreateRole = (actorRole: UserRole, targetRole: UserRole) => {
  if (actorRole === "director") {
    return targetRole === "admin" || targetRole === "teacher" || targetRole === "parent";
  }

  return actorRole === "admin" && targetRole === "parent";
};

export const studentName = (student: Student) =>
  `${student.first_name} ${student.last_name}`.trim();

export const className = (data: SchoolData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.classes.find((classRow) => classRow.id === id)?.name ?? "Class";
};

export const profileName = (data: SchoolData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.profiles.find((profile) => profile.id === id)?.full_name ?? "Profile";
};

export const studentParentIds = (data: SchoolData, student: Student) => {
  const linkedParentIds = data.studentParents
    .filter((link) => link.student_id === student.id)
    .map((link) => link.parent_id);

  return Array.from(new Set([student.parent_id, ...linkedParentIds].filter(Boolean)));
};

export const studentParentNames = (data: SchoolData, student: Student) =>
  studentParentIds(data, student)
    .map((parentId) => profileName(data, parentId))
    .join(", ");

export const titleCase = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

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
