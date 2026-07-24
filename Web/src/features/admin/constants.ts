import type { SchoolData } from "@/lib/types";
import type { ViewKey } from "./types";

export const emptyData: SchoolData = {
  profiles: [],
  academicYears: [],
  modules: [],
  classes: [],
  students: [],
  studentParents: [],
  studentContacts: [],
  grades: [],
  announcements: [],
};

export const views: Array<{ key: ViewKey; label: string }> = [
  { key: "dashboard", label: "Dashboard" },
  { key: "users", label: "Users" },
  { key: "students", label: "Students" },
  { key: "classes", label: "Classes & modules" },
  { key: "announcements", label: "Announcements" },
];
