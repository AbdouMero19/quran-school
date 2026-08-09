import { Pressable, Text, View } from "react-native";

import { styles } from "../theme/styles";
import { useLanguage } from "../i18n/LanguageContext";
import type { Announcement, AppData, ClassRow, Grade, Student } from "../types";
import { roleLabels } from "../constants/school";
import {
  className,
  formatDate,
  gradingTypeName,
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
      {classRow.description ? (
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{classRow.description}</Text>
      ) : null}
    </Pressable>
  );
}

export function GradeCard({ data, grade }: { data: AppData; grade: Grade }) {
  const { isRTL, translate } = useLanguage();
  const student = data.students.find((item) => item.id === grade.student_id);

  return (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
          {student ? studentName(student) : translate("Student")}
        </Text>
        <Text style={styles.scoreText}>{translate(grade.score)}</Text>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {className(data, grade.class_id)} - {gradingTypeName(data, grade.grade_type, isRTL)}
      </Text>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {formatDate(grade.evaluation_date)}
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
  const target = (() => {
    if (announcement.target_audience === "specific_class") {
      return className(data, announcement.target_class_id);
    }

    if (announcement.target_audience === "specific_roles") {
      return (announcement.target_roles ?? [])
        .map((role) => translate(roleLabels[role]))
        .join(", ");
    }

    if (announcement.target_audience === "specific_students") {
      return `${translate("Selected students")} (${announcement.target_student_ids?.length ?? 0})`;
    }

    return translate("Everyone");
  })();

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
