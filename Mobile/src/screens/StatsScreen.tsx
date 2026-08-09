import { View } from "react-native";

import { MetricCard, Section } from "../components/ui";
import { styles } from "../theme/styles";
import type { AppData } from "../types";
import { hasProfileRole } from "../utils/school";

export function StatsScreen({ data }: { data: AppData }) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const activeStudents = data.students.filter(
    (student) => student.status === "active",
  ).length;
  const pendingStudents = data.students.filter(
    (student) => student.status === "pending",
  ).length;
  const assignedStudents = data.students.filter(
    (student) => student.class_id,
  ).length;
  const assignedPercentage =
    data.students.length === 0
      ? 0
      : Math.round((assignedStudents / data.students.length) * 100);
  const classesAtCapacity = data.classes.filter((classRow) => {
    if (!classRow.capacity || classRow.capacity <= 0) {
      return false;
    }

    const assignedCount = data.students.filter(
      (student) => student.class_id === classRow.id,
    ).length;
    return assignedCount >= classRow.capacity;
  }).length;
  const gradesThisMonth = data.grades.filter((grade) =>
    grade.evaluation_date?.startsWith(currentMonth),
  ).length;
  const absencesThisMonth = data.absences.filter((absence) =>
    absence.absence_date.startsWith(currentMonth),
  ).length;

  return (
    <View style={styles.stack}>
      <Section title="People">
        <View style={styles.metricGrid}>
          <MetricCard label="Total students" value={String(data.students.length)} />
          <MetricCard label="Active students" value={String(activeStudents)} />
          <MetricCard label="Pending students" value={String(pendingStudents)} />
          <MetricCard
            label="Student accounts"
            value={String(
              data.profiles.filter((person) => hasProfileRole(person, "student")).length,
            )}
          />
          <MetricCard
            label="Parents"
            value={String(
              data.profiles.filter((person) => hasProfileRole(person, "parent")).length,
            )}
          />
          <MetricCard
            label="Teachers"
            value={String(
              data.profiles.filter((person) => hasProfileRole(person, "teacher")).length,
            )}
          />
          <MetricCard
            label="Admins"
            value={String(
              data.profiles.filter((person) => hasProfileRole(person, "admin")).length,
            )}
          />
          <MetricCard
            label="Directors"
            value={String(
              data.profiles.filter((person) => hasProfileRole(person, "director")).length,
            )}
          />
        </View>
      </Section>

      <Section title="School activity">
        <View style={styles.metricGrid}>
          <MetricCard label="Classes" value={String(data.classes.length)} />
          <MetricCard
            label="Students assigned to classes"
            value={`${assignedPercentage}%`}
          />
          <MetricCard
            label="Classes at capacity"
            value={String(classesAtCapacity)}
          />
          <MetricCard label="Grades this month" value={String(gradesThisMonth)} />
          <MetricCard
            label="Absences this month"
            value={String(absencesThisMonth)}
          />
          <MetricCard
            label="Published announcements"
            value={String(
              data.announcements.filter(
                (announcement) => announcement.is_published === true,
              ).length,
            )}
          />
        </View>
      </Section>
    </View>
  );
}
