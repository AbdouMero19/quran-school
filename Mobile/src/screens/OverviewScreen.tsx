import { View } from "react-native";

import { AnnouncementCard, GradeCard } from "../components/cards";
import { EmptyState, MetricCard, Section, SmallButton } from "../components/ui";
import { styles } from "../theme/styles";
import type { AppData, Profile } from "../types";
import { isParentOfStudent } from "../utils/school";

export function OverviewScreen({
  data,
  onViewAllGrades,
  profile,
}: {
  data: AppData;
  onViewAllGrades: () => void;
  profile: Profile;
}) {
  const visibleStudents =
    profile.role === "parent"
      ? data.students.filter((student) => isParentOfStudent(data, student, profile.id))
      : data.students;
  const activeStudents = visibleStudents.filter((student) => student.status === "active");
  const recentGrades = data.grades.slice(0, 2);
  const recentAnnouncements = data.announcements.slice(0, 3);

  return (
    <View style={styles.stack}>
      <View style={styles.metricGrid}>
        <MetricCard
          label={profile.role === "parent" ? "Children" : "Students"}
          value={String(activeStudents.length)}
        />
        <MetricCard label="Classes" value={String(data.classes.length)} />
        <MetricCard label="Grades" value={String(data.grades.length)} />
        <MetricCard label="News" value={String(data.announcements.length)} />
      </View>

      <Section
        action={<SmallButton label="View all" onPress={onViewAllGrades} />}
        title="Recent grades"
      >
        {recentGrades.length === 0 ? (
          <EmptyState text="No grades yet." />
        ) : (
          recentGrades.map((grade) => (
            <GradeCard key={grade.id} data={data} grade={grade} />
          ))
        )}
      </Section>

      <Section title="Announcements">
        {recentAnnouncements.length === 0 ? (
          <EmptyState text="No announcements yet." />
        ) : (
          recentAnnouncements.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              data={data}
            />
          ))
        )}
      </Section>
    </View>
  );
}
