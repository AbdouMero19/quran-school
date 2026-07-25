import type { AppData, Profile } from "../types";

const demoParentOne = "demo-parent-1";
const demoParentTwo = "demo-parent-2";
const demoTeacherOne = "demo-teacher-1";
const demoTeacherTwo = "demo-teacher-2";
const demoYear = "demo-year-2026";
const quranModule = "demo-module-quran";
const tajweedModule = "demo-module-tajweed";
const hadithModule = "demo-module-hadith";
const beginnerClass = "demo-class-beginner";
const intermediateClass = "demo-class-intermediate";
const studentAmina = "demo-student-amina";
const studentYacine = "demo-student-yacine";
const studentMeriem = "demo-student-meriem";

export function createDemoData(currentProfile: Profile): AppData {
  const teacherOne =
    currentProfile.role === "teacher" ? currentProfile.id : demoTeacherOne;
  const parentOne =
    currentProfile.role === "parent" ? currentProfile.id : demoParentOne;

  const profiles: Profile[] = [
    currentProfile,
    {
      id: demoTeacherOne,
      role: "teacher" as const,
      full_name: "Ustadh Karim Benali",
      phone_number: "+213 555 010 100",
      is_active: true,
    },
    {
      id: demoTeacherTwo,
      role: "teacher" as const,
      full_name: "Ustadha Samia Haddad",
      phone_number: "+213 555 010 200",
      is_active: true,
    },
    {
      id: demoParentOne,
      role: "parent" as const,
      full_name: "Nadia Meridja",
      phone_number: "+213 555 010 300",
      is_active: true,
    },
    {
      id: demoParentTwo,
      role: "parent" as const,
      full_name: "Omar Rahmani",
      phone_number: "+213 555 010 400",
      is_active: true,
    },
  ].filter(
    (profile, index, rows) =>
      rows.findIndex((candidate) => candidate.id === profile.id) === index,
  );

  return {
    profiles,
    academicYears: [
      {
        id: demoYear,
        name: "2025-2026",
        is_active: true,
      },
    ],
    modules: [
      {
        id: quranModule,
        name: "Quran Recitation",
        description: "Memorization, revision, and recitation tracking.",
        code: "QUR-101",
      },
      {
        id: tajweedModule,
        name: "Tajweed",
        description: "Letters, pronunciation rules, and guided practice.",
        code: "TAJ-101",
      },
      {
        id: hadithModule,
        name: "Hadith & Sunnah",
        description: "Short hadiths, manners, and daily practice.",
        code: "HAD-101",
      },
    ],
    classes: [
      {
        id: beginnerClass,
        name: "Beginners A",
        description: "Young students starting short surahs and basic adab.",
        teacher_id: teacherOne,
        academic_year_id: demoYear,
        capacity: 18,
        current_students: 2,
        is_active: true,
      },
      {
        id: intermediateClass,
        name: "Intermediate B",
        description: "Students revising Juz Amma and building tajweed fluency.",
        teacher_id: demoTeacherTwo,
        academic_year_id: demoYear,
        capacity: 20,
        current_students: 1,
        is_active: true,
      },
    ],
    students: [
      {
        id: studentAmina,
        first_name: "Amina",
        last_name: "Meridja",
        date_of_birth: "2017-04-12",
        gender: "female",
        parent_id: parentOne,
        class_id: beginnerClass,
        enrollment_date: "2025-09-07",
        status: "active",
        notes: "Needs gentle revision before moving to new ayat.",
      },
      {
        id: studentYacine,
        first_name: "Yacine",
        last_name: "Rahmani",
        date_of_birth: "2016-11-03",
        gender: "male",
        parent_id: demoParentTwo,
        class_id: beginnerClass,
        enrollment_date: "2025-09-07",
        status: "active",
        notes: "Strong participation during group recitation.",
      },
      {
        id: studentMeriem,
        first_name: "Meriem",
        last_name: "Rahmani",
        date_of_birth: "2014-02-19",
        gender: "female",
        parent_id: demoParentTwo,
        class_id: intermediateClass,
        enrollment_date: "2024-09-08",
        status: "active",
        notes: "Currently revising Surah Al-Mulk.",
      },
    ],
    studentParents: [
      {
        student_id: studentAmina,
        parent_id: parentOne,
        relationship: "mother",
        is_primary: true,
      },
      {
        student_id: studentYacine,
        parent_id: demoParentTwo,
        relationship: "father",
        is_primary: true,
      },
      {
        student_id: studentMeriem,
        parent_id: demoParentTwo,
        relationship: "father",
        is_primary: true,
      },
      {
        student_id: studentMeriem,
        parent_id: parentOne,
        relationship: "mother",
        is_primary: false,
      },
    ],
    studentContacts: [],
    grades: [
      {
        id: "demo-grade-1",
        student_id: studentAmina,
        class_id: beginnerClass,
        module_id: quranModule,
        teacher_id: teacherOne,
        grade_type: "participation",
        score: "Surah Al-Fil",
        max_score: null,
        evaluation_date: "2026-05-11",
        notes: "Recited clearly with small pauses corrected.",
      },
      {
        id: "demo-grade-2",
        student_id: studentYacine,
        class_id: beginnerClass,
        module_id: tajweedModule,
        teacher_id: teacherOne,
        grade_type: "quiz",
        score: "8/10",
        max_score: 10,
        evaluation_date: "2026-05-09",
        notes: "Good work on heavy and light letters.",
      },
      {
        id: "demo-grade-3",
        student_id: studentMeriem,
        class_id: intermediateClass,
        module_id: hadithModule,
        teacher_id: demoTeacherTwo,
        grade_type: "assignment",
        score: "A",
        max_score: null,
        evaluation_date: "2026-05-06",
        notes: "Memorized the hadith and explained the meaning well.",
      },
    ],
    schedules: [
      {
        id: "demo-schedule-1",
        class_id: beginnerClass,
        day_of_week: "saturday",
        start_time: "09:00",
        end_time: "10:30",
        location: "Room 1",
        notes: "Revision and new memorization.",
        is_active: true,
      },
      {
        id: "demo-schedule-2",
        class_id: beginnerClass,
        day_of_week: "tuesday",
        start_time: "17:00",
        end_time: "18:00",
        location: "Room 1",
        notes: null,
        is_active: true,
      },
      {
        id: "demo-schedule-3",
        class_id: intermediateClass,
        day_of_week: "sunday",
        start_time: "10:45",
        end_time: "12:15",
        location: "Room 2",
        notes: "Tajweed practice included.",
        is_active: true,
      },
    ],
    absences: [
      {
        id: "demo-absence-1",
        student_id: studentAmina,
        class_id: beginnerClass,
        teacher_id: teacherOne,
        absence_date: "2026-05-04",
        notes: "Parent notified after class.",
        created_at: "2026-05-04T10:40:00Z",
      },
      {
        id: "demo-absence-2",
        student_id: studentMeriem,
        class_id: intermediateClass,
        teacher_id: demoTeacherTwo,
        absence_date: "2026-04-26",
        notes: null,
        created_at: "2026-04-26T12:20:00Z",
      },
    ],
    announcements: [
      {
        id: "demo-announcement-1",
        title: "Parent meeting this Saturday",
        content:
          "Teachers will share student progress after Asr. Parents may bring questions about memorization plans.",
        author_id: currentProfile.id,
        target_audience: "parents",
        target_class_id: null,
        is_published: true,
        published_at: "2026-05-12T10:00:00Z",
      },
      {
        id: "demo-announcement-2",
        title: "Revision week",
        content:
          "All classes will focus on revision this week before new memorization starts next Sunday.",
        author_id: currentProfile.id,
        target_audience: "all",
        target_class_id: null,
        is_published: true,
        published_at: "2026-05-10T09:30:00Z",
      },
      {
        id: "demo-announcement-3",
        title: "Beginners A reminder",
        content:
          "Please help children revise Surah Al-Fil and Surah Quraysh before the next lesson.",
        author_id: teacherOne,
        target_audience: "specific_class",
        target_class_id: beginnerClass,
        is_published: true,
        published_at: "2026-05-08T18:15:00Z",
      },
    ],
    announcementReads: [],
    absenceReads: [],
  };
}
