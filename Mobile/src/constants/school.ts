import type {
  AppData,
  Audience,
  DayOfWeek,
  GovernmentSchoolLevel,
  GradingType,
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
  gradingTypes: [],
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

export const defaultGradingTypes: GradingType[] = [
  {
    id: "participation",
    name_en: "Participation",
    name_ar: "\u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629",
    is_active: true,
    display_order: 10,
    created_by: null,
  },
  {
    id: "attendance",
    name_en: "Attendance",
    name_ar: "\u0627\u0644\u062d\u0636\u0648\u0631",
    is_active: true,
    display_order: 20,
    created_by: null,
  },
  {
    id: "memorization",
    name_en: "Memorization",
    name_ar: "\u0627\u0644\u062d\u0641\u0638",
    is_active: true,
    display_order: 30,
    created_by: null,
  },
  {
    id: "discipline",
    name_en: "Discipline",
    name_ar: "\u0627\u0644\u0627\u0646\u0636\u0628\u0627\u0637",
    is_active: true,
    display_order: 40,
    created_by: null,
  },
  {
    id: "exam",
    name_en: "Exam",
    name_ar: "\u0627\u0644\u0627\u062e\u062a\u0628\u0627\u0631",
    is_active: true,
    display_order: 50,
    created_by: null,
  },
];

export const gradeScorePresets = [
  "Excellent",
  "Very Good",
  "Good",
  "Satisfactory",
  "Needs Improvement",
] as const;

export const audiences: Audience[] = [
  "all",
  "specific_roles",
  "specific_class",
];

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
  student: "Student",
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
