import { Pressable, Text, View } from "react-native";

import { styles } from "../theme/styles";
import type { Announcement, AppData, ClassRow, Grade, Module, Student } from "../types";
import {
  academicYearName,
  className,
  formatDate,
  profileName,
  studentParentNames,
  studentName,
  titleCase,
} from "../utils/school";

export function StudentCard({
  data,
  onPress,
  student,
}: {
  data: AppData;
  onPress?: () => void;
  student: Student;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.itemCard,
        onPress && styles.itemCardInteractive,
        pressed && styles.itemCardPressed,
      ]}
    >
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{studentName(student)}</Text>
        <Text style={styles.badgeText}>{titleCase(student.status ?? "active")}</Text>
      </View>
      <Text style={styles.itemMeta}>Class: {className(data, student.class_id)}</Text>
      <Text style={styles.itemMeta}>Parents: {studentParentNames(data, student)}</Text>
      {student.notes ? <Text style={styles.itemBody}>{student.notes}</Text> : null}
    </Pressable>
  );
}

export function ClassCard({
  classRow,
  data,
  onPress,
}: {
  classRow: ClassRow;
  data: AppData;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.itemCard,
        onPress && styles.itemCardInteractive,
        pressed && styles.itemCardPressed,
      ]}
    >
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{classRow.name}</Text>
        <Text style={styles.badgeText}>
          {classRow.current_students ?? 0}/{classRow.capacity ?? 0}
        </Text>
      </View>
      <Text style={styles.itemMeta}>Teacher: {profileName(data, classRow.teacher_id)}</Text>
      <Text style={styles.itemMeta}>
        Year: {academicYearName(data, classRow.academic_year_id)}
      </Text>
      {classRow.description ? (
        <Text style={styles.itemBody}>{classRow.description}</Text>
      ) : null}
    </Pressable>
  );
}

export function ModuleCard({
  moduleRow,
  onPress,
}: {
  moduleRow: Module;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.itemCard,
        onPress && styles.itemCardInteractive,
        pressed && styles.itemCardPressed,
      ]}
    >
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{moduleRow.name}</Text>
        <Text style={styles.badgeText}>{moduleRow.code}</Text>
      </View>
      {moduleRow.description ? (
        <Text style={styles.itemMeta}>{moduleRow.description}</Text>
      ) : null}
    </Pressable>
  );
}

export function GradeCard({ data, grade }: { data: AppData; grade: Grade }) {
  const student = data.students.find((item) => item.id === grade.student_id);
  const moduleRow = data.modules.find((item) => item.id === grade.module_id);
  const contextLabel = moduleRow?.name ?? className(data, grade.class_id);

  return (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{student ? studentName(student) : "Student"}</Text>
        <Text style={styles.scoreText}>{grade.score}</Text>
      </View>
      <Text style={styles.itemMeta}>
        {contextLabel} - {titleCase(grade.grade_type)}
      </Text>
      <Text style={styles.itemMeta}>
        {className(data, grade.class_id)} - {formatDate(grade.evaluation_date)}
      </Text>
      {grade.notes ? <Text style={styles.itemBody}>{grade.notes}</Text> : null}
    </View>
  );
}

export function AnnouncementCard({
  announcement,
  data,
}: {
  announcement: Announcement;
  data: AppData;
}) {
  const target =
    announcement.target_audience === "specific_class"
      ? className(data, announcement.target_class_id)
      : titleCase(announcement.target_audience);

  return (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{announcement.title}</Text>
        <Text style={styles.badgeText}>{target}</Text>
      </View>
      <Text style={styles.itemMeta}>{formatDate(announcement.published_at)}</Text>
      <Text style={styles.itemBody}>{announcement.content}</Text>
    </View>
  );
}
