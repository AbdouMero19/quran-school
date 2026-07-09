import type { TabKey, UserRole } from "../types";

type TabItem = {
  key: TabKey;
  label: string;
};

export function getTabs(role: UserRole): TabItem[] {
  if (role === "parent") {
    return [
      { key: "children", label: "Children" },
      { key: "schedule", label: "Schedule" },
      { key: "grades", label: "Grades" },
      { key: "announcements", label: "News" },
    ];
  }

  if (role === "teacher") {
    return [
      { key: "overview", label: "Home" },
      { key: "students", label: "Students" },
      { key: "schedule", label: "Schedule" },
      { key: "grades", label: "Grades" },
      { key: "announcements", label: "News" },
    ];
  }

  return [
    { key: "overview", label: "Home" },
    { key: "users", label: "Users" },
    { key: "students", label: "Students" },
    { key: "classes", label: "Classes" },
    { key: "schedule", label: "Schedule" },
    { key: "grades", label: "Grades" },
    { key: "announcements", label: "News" },
  ];
}
