import { Pressable, Text, View } from "react-native";

import { styles } from "../theme/styles";
import { useLanguage } from "../i18n/LanguageContext";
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
  const { isRTL, translate } = useLanguage();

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
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{studentName(student)}</Text>
        <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
          {translate(titleCase(student.status ?? "active"))}
        </Text>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {translate("Class")}: {className(data, student.class_id)}
      </Text>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {translate("Parents")}: {studentParentNames(data, student)}
      </Text>
      {student.notes ? (
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{student.notes}</Text>
      ) : null}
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
  const { isRTL, translate } = useLanguage();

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
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{classRow.name}</Text>
        <Text style={styles.badgeText}>
          {classRow.current_students ?? 0}/{classRow.capacity ?? 0}
        </Text>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {translate("Teacher")}: {profileName(data, classRow.teacher_id)}
      </Text>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {translate("Academic year")}: {academicYearName(data, classRow.academic_year_id)}
      </Text>
      {classRow.description ? (
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{classRow.description}</Text>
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
  const { isRTL } = useLanguage();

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
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{moduleRow.name}</Text>
        <Text style={styles.badgeText}>{moduleRow.code}</Text>
      </View>
      {moduleRow.description ? (
        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>{moduleRow.description}</Text>
      ) : null}
    </Pressable>
  );
}

export function GradeCard({ data, grade }: { data: AppData; grade: Grade }) {
  const { isRTL, translate } = useLanguage();
  const student = data.students.find((item) => item.id === grade.student_id);
  const moduleRow = data.modules.find((item) => item.id === grade.module_id);
  const contextLabel = moduleRow?.name ?? className(data, grade.class_id);

  return (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
          {student ? studentName(student) : translate("Student")}
        </Text>
        <Text style={styles.scoreText}>{grade.score}</Text>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {contextLabel} - {translate(titleCase(grade.grade_type))}
      </Text>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {className(data, grade.class_id)} - {formatDate(grade.evaluation_date)}
      </Text>
      {grade.notes ? (
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{grade.notes}</Text>
      ) : null}
    </View>
  );
}

export function AnnouncementCard({
  announcement,
  data,
  isUnread = false,
  onPress,
}: {
  announcement: Announcement;
  data: AppData;
  isUnread?: boolean;
  onPress?: () => void;
}) {
  const { isRTL, translate } = useLanguage();
  const target =
    announcement.target_audience === "specific_class"
      ? className(data, announcement.target_class_id)
      : translate(titleCase(announcement.target_audience));

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.itemCard,
        isUnread && styles.itemCardUnread,
        onPress && styles.itemCardInteractive,
        pressed && styles.itemCardPressed,
      ]}
    >
      <View style={styles.itemHeader}>
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{announcement.title}</Text>
        <View style={styles.itemBadgeGroup}>
          {isUnread ? (
            <View style={styles.unreadPill}>
              <Text style={styles.unreadPillText}>{translate("New")}</Text>
            </View>
          ) : null}
          <Text style={styles.badgeText}>{target}</Text>
        </View>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {formatDate(announcement.published_at)}
      </Text>
      <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{announcement.content}</Text>
    </Pressable>
  );
}
