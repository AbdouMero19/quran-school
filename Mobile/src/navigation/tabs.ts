import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

import type { TabKey, UserRole } from "../types";

export type TabItem = {
  icon: ComponentProps<typeof Ionicons>["name"];
  key: TabKey;
  label: string;
};

export function getTabs(role: UserRole): TabItem[] {
  if (role === "student") {
    return [
      { key: "overview", label: "Home", icon: "home-outline" },
      { key: "students", label: "My student profile", icon: "school-outline" },
      { key: "classes", label: "My class", icon: "library-outline" },
      { key: "schedule", label: "Schedule", icon: "calendar-outline" },
      { key: "grades", label: "Grades", icon: "ribbon-outline" },
      { key: "absences", label: "Absences", icon: "clipboard-outline" },
      { key: "announcements", label: "News", icon: "notifications-outline" },
      { key: "profile", label: "My profile", icon: "person-circle-outline" },
    ];
  }

  if (role === "parent") {
    return [
      { key: "overview", label: "Home", icon: "home-outline" },
      { key: "students", label: "Students", icon: "people-circle-outline" },
      { key: "classes", label: "My classes", icon: "library-outline" },
      { key: "schedule", label: "Schedule", icon: "calendar-outline" },
      { key: "grades", label: "Grades", icon: "ribbon-outline" },
      { key: "absences", label: "Absences", icon: "clipboard-outline" },
      { key: "announcements", label: "News", icon: "notifications-outline" },
      { key: "profile", label: "My profile", icon: "person-circle-outline" },
    ];
  }

  if (role === "teacher") {
    return [
      { key: "overview", label: "Home", icon: "home-outline" },
      { key: "classes", label: "My classes", icon: "library-outline" },
      { key: "students", label: "Students", icon: "school-outline" },
      { key: "schedule", label: "Schedule", icon: "calendar-outline" },
      { key: "grades", label: "Grades", icon: "ribbon-outline" },
      { key: "attendance", label: "Mark absences", icon: "checkmark-done-outline" },
      { key: "absences", label: "Absences", icon: "clipboard-outline" },
      { key: "announcements", label: "News", icon: "notifications-outline" },
      { key: "profile", label: "My profile", icon: "person-circle-outline" },
    ];
  }

  return [
    { key: "overview", label: "Home", icon: "home-outline" },
    { key: "users", label: "Users", icon: "people-outline" },
    { key: "students", label: "Students", icon: "school-outline" },
    { key: "classes", label: "Classes", icon: "library-outline" },
    { key: "schedule", label: "Schedule", icon: "calendar-outline" },
    { key: "grades", label: "Grades", icon: "ribbon-outline" },
    { key: "attendance", label: "Mark absences", icon: "checkmark-done-outline" },
    { key: "absences", label: "Absences", icon: "clipboard-outline" },
    { key: "announcements", label: "News", icon: "notifications-outline" },
    { key: "stats", label: "Stats", icon: "stats-chart-outline" },
    { key: "profile", label: "My profile", icon: "person-circle-outline" },
  ];
}

export function getHomeItems(role: UserRole) {
  return getTabs(role).filter((tab) => tab.key !== "overview");
}
