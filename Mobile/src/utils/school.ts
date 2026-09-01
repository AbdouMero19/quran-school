import type { AppData, Profile, Student, UserRole } from "../types";

export const isStaff = (role: UserRole) =>
  role === "director" || role === "admin" || role === "teacher";

export const canManageSchool = (role: UserRole) =>
  role === "director" || role === "admin";

export const hasProfileRole = (profile: Profile, role: UserRole) =>
  (profile.roles ?? [profile.role]).includes(role);

export const canCreateRole = (actorRole: UserRole, targetRole: UserRole) => {
  return (
    (actorRole === "director" || actorRole === "admin") &&
    ["director", "admin", "teacher", "parent", "student"].includes(targetRole)
  );
};

// Algeria determines official Hijri dates by moon sighting. The observational
// Islamic calendar currently aligns with the Ministry's announced month starts;
// keep this centralized so an official one-day correction can be applied here.
const ALGERIAN_HIJRI_CALENDAR = "islamic";

export const formatDate = (
  value: string | null,
  language: "en" | "ar" = "en",
) => {
  if (!value) {
    return "No date";
  }

  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value,
  );
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const locale = language === "ar" ? "ar-DZ" : "en-DZ";
  const gregorian = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

  try {
    const hijri = new Intl.DateTimeFormat(
      `${locale}-u-ca-${ALGERIAN_HIJRI_CALENDAR}`,
      {
        day: "numeric",
        era: "short",
        month: "long",
        year: "numeric",
      },
    ).format(date);

    return `${hijri}\n${gregorian}`;
  } catch {
    return gregorian;
  }
};

export const titleCase = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const gradingTypeName = (
  data: AppData,
  gradingTypeId: string,
  isRTL = false,
) => {
  const gradingType = data.gradingTypes.find((type) => type.id === gradingTypeId);

  if (!gradingType) {
    return titleCase(gradingTypeId);
  }

  return isRTL && gradingType.name_ar?.trim()
    ? gradingType.name_ar
    : gradingType.name_en;
};

export const matchesSearch = (query: string, ...values: unknown[]) => {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  if (!normalizedQuery) {
    return true;
  }

  return values.some((value) =>
    String(value ?? "")
      .toLocaleLowerCase()
      .includes(normalizedQuery),
  );
};

export const studentName = (student: Student) =>
  `${student.first_name} ${student.last_name}`.trim();

export const className = (data: AppData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.classes.find((classRow) => classRow.id === id)?.name ?? "Class";
};

export const profileName = (data: AppData, id: string | null) => {
  if (!id) {
    return "Unassigned";
  }

  return data.profiles.find((person) => person.id === id)?.full_name ?? "Profile";
};

export const studentParentIds = (data: AppData, student: Student) => {
  const linkedParentIds = data.studentParents
    .filter((link) => link.student_id === student.id)
    .map((link) => link.parent_id);

  return Array.from(
    new Set(
      [student.parent_id, ...linkedParentIds].filter(
        (parentId): parentId is string => Boolean(parentId),
      ),
    ),
  );
};

export const isParentOfStudent = (data: AppData, student: Student, parentId: string) =>
  studentParentIds(data, student).includes(parentId);

export const studentParentNames = (data: AppData, student: Student) =>
  studentParentIds(data, student)
    .map((parentId) => profileName(data, parentId))
    .join(", ");
