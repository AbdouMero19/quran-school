import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  CalendarField,
  ChoiceRow,
  EmptyState,
  Field,
  PaginationControls,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import { sendSchoolNotification } from "../lib/schoolNotifications";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Profile, Student } from "../types";
import {
  canManageSchool,
  matchesSearch,
  studentName,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

function todayIsoDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = `${today.getMonth() + 1}`.padStart(2, "0");
  const day = `${today.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const sortStudents = (students: Student[]) =>
  [...students].sort((left, right) =>
    studentName(left).localeCompare(studentName(right)),
  );

export function AttendanceScreen({
  data,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const { isRTL, translate } = useLanguage();
  const availableClasses = useMemo(
    () =>
      data.classes
        .filter(
          (classRow) =>
            classRow.is_active !== false &&
            (canManageSchool(profile.role) ||
              classRow.teacher_id === profile.id),
        )
        .sort((left, right) => left.name.localeCompare(right.name)),
    [data.classes, profile.id, profile.role],
  );
  const [classId, setClassId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(todayIsoDate());
  const [query, setQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [locallyRecordedKeys, setLocallyRecordedKeys] = useState<string[]>([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (
      availableClasses.length > 0 &&
      !availableClasses.some((classRow) => classRow.id === classId)
    ) {
      setClassId(availableClasses[0].id);
      setSelectedStudentIds([]);
      setIsReviewing(false);
    }
  }, [availableClasses, classId]);

  const selectedClass = availableClasses.find(
    (classRow) => classRow.id === classId,
  );
  const classStudents = useMemo(
    () =>
      sortStudents(
        data.students.filter(
          (student) =>
            student.class_id === classId &&
            (student.status ?? "active") === "active",
        ),
      ),
    [classId, data.students],
  );
  const recordedStudentIds = useMemo(() => {
    const ids = data.absences
      .filter(
        (absence) =>
          absence.class_id === classId &&
          absence.absence_date === attendanceDate,
      )
      .map((absence) => absence.student_id);

    locallyRecordedKeys.forEach((key) => {
      const prefix = `${classId}\u0000${attendanceDate}\u0000`;
      if (key.startsWith(prefix)) {
        ids.push(key.slice(prefix.length));
      }
    });

    return new Set(ids);
  }, [attendanceDate, classId, data.absences, locallyRecordedKeys]);
  const unrecordedStudents = classStudents.filter(
    (student) => !recordedStudentIds.has(student.id),
  );
  const matchingUnrecordedStudents = unrecordedStudents.filter((student) =>
    matchesSearch(query, studentName(student)),
  );
  const recordedStudents = classStudents.filter(
    (student) =>
      recordedStudentIds.has(student.id) &&
      matchesSearch(query, studentName(student)),
  );
  const selectedStudents = classStudents.filter((student) =>
    selectedStudentIds.includes(student.id),
  );
  const pagination = usePagination(
    matchingUnrecordedStudents,
    `${classId}\u0000${attendanceDate}\u0000${query}`,
  );

  const resetDraft = () => {
    setSelectedStudentIds([]);
    setIsReviewing(false);
  };

  const handleClassChange = (value: string) => {
    setClassId(value);
    setQuery("");
    resetDraft();
  };

  const handleDateChange = (value: string) => {
    setAttendanceDate(value);
    resetDraft();
  };

  const toggleAbsent = (studentId: string) => {
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
    setIsReviewing(false);
  };

  const handleSave = async () => {
    if (!classId || selectedStudentIds.length === 0 || isSaving) {
      return;
    }

    setIsSaving(true);
    setNotice("");

    const { data: createdAbsences, error } = await supabase
      .from("student_absences")
      .upsert(
        selectedStudentIds.map((studentId) => ({
          absence_date: attendanceDate,
          class_id: classId,
          notes: null,
          student_id: studentId,
          teacher_id: profile.id,
        })),
        {
          ignoreDuplicates: true,
          onConflict: "student_id,class_id,absence_date",
        },
      )
      .select("id, student_id");

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    const savedStudentIds = [...selectedStudentIds];
    setLocallyRecordedKeys((current) => [
      ...current,
      ...savedStudentIds.map(
        (studentId) => `${classId}\u0000${attendanceDate}\u0000${studentId}`,
      ),
    ]);
    setSelectedStudentIds([]);
    setIsReviewing(false);

    const notificationResults = await Promise.allSettled(
      (createdAbsences ?? []).map((absence) =>
        sendSchoolNotification({
          absenceId: absence.id,
          type: "absence",
        }),
      ),
    );
    const failedNotifications = notificationResults.filter(
      (result) => result.status === "rejected",
    ).length;
    let message = `${savedStudentIds.length} absence records saved.`;

    if (failedNotifications > 0) {
      message += ` ${failedNotifications} parent notifications could not be sent.`;
    }

    setNotice(message);
    onRefresh();
    setIsSaving(false);
  };

  if (profile.role === "parent") {
    return <EmptyState text="This screen is available to staff only." />;
  }

  return (
    <View style={styles.stack}>
      <Section title="Mark absences">
        {availableClasses.length === 0 ? (
          <EmptyState
            text={
              profile.role === "teacher"
                ? "No classes assigned to you."
                : "No classes available."
            }
          />
        ) : (
          <>
            <View style={styles.formBox}>
              <ChoiceRow
                choices={availableClasses.map((classRow) => ({
                  label: classRow.name,
                  value: classRow.id,
                }))}
                label="Class"
                onChange={handleClassChange}
                value={classId}
              />
              <CalendarField
                label="Absence date"
                maxDate={todayIsoDate()}
                onChange={handleDateChange}
                value={attendanceDate}
              />
            </View>

            {selectedClass && classStudents.length > 0 ? (
              <>
                <View
                  style={[
                    styles.attendanceSummary,
                    isRTL && styles.rtlRow,
                  ]}
                >
                  <View style={styles.attendanceSummaryItem}>
                    <Text style={styles.attendanceSummaryValue}>
                      {classStudents.length}
                    </Text>
                    <Text
                      style={[
                        styles.attendanceSummaryLabel,
                        isRTL && styles.rtlText,
                      ]}
                    >
                      {translate("Students")}
                    </Text>
                  </View>
                  <View style={styles.attendanceSummaryItem}>
                    <Text style={styles.attendanceSummaryValue}>
                      {selectedStudentIds.length}
                    </Text>
                    <Text
                      style={[
                        styles.attendanceSummaryLabel,
                        isRTL && styles.rtlText,
                      ]}
                    >
                      {translate("Selected absent")}
                    </Text>
                  </View>
                  <View style={styles.attendanceSummaryItem}>
                    <Text style={styles.attendanceSummaryValue}>
                      {recordedStudentIds.size}
                    </Text>
                    <Text
                      style={[
                        styles.attendanceSummaryLabel,
                        isRTL && styles.rtlText,
                      ]}
                    >
                      {translate("Already recorded")}
                    </Text>
                  </View>
                </View>

                <Field
                  autoCapitalize="words"
                  label="Search class roster"
                  onChangeText={setQuery}
                  placeholder="Student name"
                  value={query}
                />

                {matchingUnrecordedStudents.length === 0 ? (
                  <EmptyState
                    text={
                      query.trim()
                        ? "No students match your search."
                        : "All students are already recorded absent for this date."
                    }
                  />
                ) : (
                  <>
                    {pagination.pageItems.map((student) => {
                      const selected = selectedStudentIds.includes(student.id);

                      return (
                        <View
                          key={student.id}
                          style={[
                            styles.attendanceStudentCard,
                            selected && styles.attendanceStudentCardSelected,
                            isRTL && styles.rtlRow,
                          ]}
                        >
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.attendanceStudentName,
                              isRTL && styles.rtlText,
                            ]}
                          >
                            {studentName(student)}
                          </Text>
                          <Pressable
                            accessibilityLabel={translate(
                              selected ? "Undo absent selection" : "Mark absent",
                            )}
                            accessibilityRole="button"
                            onPress={() => toggleAbsent(student.id)}
                            style={[
                              styles.attendanceAbsentButton,
                              selected && styles.attendanceUndoButton,
                              isRTL && styles.rtlRow,
                            ]}
                          >
                            <Ionicons
                              color={selected ? "#126f62" : "#b42318"}
                              name={selected ? "arrow-undo-outline" : "close-circle-outline"}
                              size={18}
                            />
                            <Text
                              style={[
                                styles.attendanceAbsentButtonText,
                                selected && styles.attendanceUndoButtonText,
                              ]}
                            >
                              {translate(selected ? "Undo" : "Mark absent")}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                    <PaginationControls
                      currentPage={pagination.currentPage}
                      onPageChange={pagination.setPage}
                      onPageNavigation={onScrollToTop}
                      onPageSizeChange={pagination.setPageSize}
                      pageSize={pagination.pageSize}
                      totalItems={pagination.totalItems}
                      totalPages={pagination.totalPages}
                    />
                  </>
                )}

                {isReviewing ? (
                  <View style={styles.attendanceReview}>
                    <Text
                      style={[
                        styles.attendanceReviewTitle,
                        isRTL && styles.rtlText,
                      ]}
                    >
                      {translate("Review absences")}
                    </Text>
                    {selectedStudents.map((student) => (
                      <View
                        key={student.id}
                        style={[
                          styles.attendanceReviewRow,
                          isRTL && styles.rtlRow,
                        ]}
                      >
                        <Ionicons
                          color="#b42318"
                          name="close-circle"
                          size={18}
                        />
                        <Text
                          style={[
                            styles.attendanceReviewName,
                            isRTL && styles.rtlText,
                          ]}
                        >
                          {studentName(student)}
                        </Text>
                      </View>
                    ))}
                    <PrimaryButton
                      disabled={isSaving}
                      label={isSaving ? "Saving absences..." : "Save absences"}
                      onPress={() => void handleSave()}
                    />
                    <SmallButton
                      label="Continue editing"
                      onPress={() => setIsReviewing(false)}
                    />
                  </View>
                ) : (
                  <PrimaryButton
                    disabled={selectedStudentIds.length === 0}
                    label="Review and save"
                    onPress={() => setIsReviewing(true)}
                  />
                )}

                {recordedStudents.length > 0 ? (
                  <View style={styles.attendanceRecordedSection}>
                    <Text
                      style={[
                        styles.attendanceRecordedTitle,
                        isRTL && styles.rtlText,
                      ]}
                    >
                      {translate("Already marked absent")}
                    </Text>
                    {recordedStudents.map((student) => (
                      <View
                        key={student.id}
                        style={[
                          styles.attendanceStudentCard,
                          styles.attendanceStudentCardRecorded,
                          isRTL && styles.rtlRow,
                        ]}
                      >
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.attendanceStudentName,
                            isRTL && styles.rtlText,
                          ]}
                        >
                          {studentName(student)}
                        </Text>
                        <View
                          style={[
                            styles.attendanceRecordedBadge,
                            isRTL && styles.rtlRow,
                          ]}
                        >
                          <Ionicons
                            color="#64748b"
                            name="checkmark-circle-outline"
                            size={17}
                          />
                          <Text style={styles.attendanceRecordedBadgeText}>
                            {translate("Recorded")}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </>
            ) : selectedClass ? (
              <EmptyState text="No active students are assigned to this class." />
            ) : null}
          </>
        )}
      </Section>
    </View>
  );
}
