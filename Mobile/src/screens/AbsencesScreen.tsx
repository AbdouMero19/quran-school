import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  CalendarField,
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  PaginationControls,
  PrimaryButton,
  SearchFilterPanel,
  Section,
  SmallButton,
} from "../components/ui";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import { markAbsenceSeen } from "../lib/readReceipts";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Profile, StudentAbsence } from "../types";
import {
  canManageSchool,
  className,
  formatDate,
  isParentOfStudent,
  matchesSearch,
  profileName,
  studentName,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialClassFilter?: string;
  initialStudentId?: string;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

type PeriodFilter = "__all" | "last_7_days" | "last_30_days" | "this_year";

const sortAbsences = (absences: StudentAbsence[]) =>
  [...absences].sort((left, right) =>
    right.absence_date.localeCompare(left.absence_date),
  );

function dateMatchesPeriod(date: string, period: PeriodFilter) {
  if (period === "__all") {
    return true;
  }

  const today = new Date();
  if (period === "this_year") {
    return date.startsWith(String(today.getFullYear()));
  }

  const days = period === "last_7_days" ? 6 : 29;
  const firstDate = new Date(today);
  firstDate.setHours(0, 0, 0, 0);
  firstDate.setDate(firstDate.getDate() - days);

  const absenceDate = new Date(`${date}T00:00:00`);
  return !Number.isNaN(absenceDate.getTime()) && absenceDate >= firstDate;
}

export function AbsencesScreen({
  data,
  initialClassFilter,
  initialStudentId,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const { isRTL, language, translate } = useLanguage();
  const initialStudent = data.students.find(
    (student) => student.id === initialStudentId,
  );
  const [query, setQuery] = useState(
    initialStudent ? studentName(initialStudent) : "",
  );
  const [classFilter, setClassFilter] = useState(initialClassFilter ?? "__all");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("__all");
  const [editingAbsenceId, setEditingAbsenceId] = useState<string | null>(null);
  const canManage = canManageSchool(profile.role);
  const absenceReadIds = useMemo(
    () =>
      new Set(
        data.absenceReads
          .filter((receipt) => receipt.parent_id === profile.id)
          .map((receipt) => receipt.absence_id),
      ),
    [data.absenceReads, profile.id],
  );
  const visibleAbsences = useMemo(() => {
    if (canManage) {
      return sortAbsences(data.absences);
    }

    if (profile.role === "teacher") {
      const assignedClassIds = new Set(
        data.classes
          .filter((classRow) => classRow.teacher_id === profile.id)
          .map((classRow) => classRow.id),
      );

      return sortAbsences(
        data.absences.filter((absence) =>
          assignedClassIds.has(absence.class_id),
        ),
      );
    }

    if (profile.role === "parent") {
      const studentIds = new Set(
        data.students
          .filter((student) => isParentOfStudent(data, student, profile.id))
          .map((student) => student.id),
      );

      return sortAbsences(
        data.absences.filter((absence) => studentIds.has(absence.student_id)),
      );
    }

    if (profile.role === "student") {
      const studentIds = new Set(
        data.students
          .filter((student) => student.profile_id === profile.id)
          .map((student) => student.id),
      );

      return sortAbsences(
        data.absences.filter((absence) => studentIds.has(absence.student_id)),
      );
    }

    return [];
  }, [canManage, data, profile.id, profile.role]);
  const filteredAbsences = useMemo(
    () =>
      visibleAbsences.filter((absence) => {
        const student = data.students.find(
          (item) => item.id === absence.student_id,
        );

        return (
          (classFilter === "__all" || absence.class_id === classFilter) &&
          dateMatchesPeriod(absence.absence_date, periodFilter) &&
          matchesSearch(
            query,
            student ? studentName(student) : null,
            className(data, absence.class_id),
            profileName(data, absence.teacher_id),
            absence.absence_date,
            formatDate(absence.absence_date, language),
            absence.notes,
          )
        );
      }),
    [
      classFilter,
      data,
      periodFilter,
      query,
      visibleAbsences,
    ],
  );
  const availableClassIds = new Set(
    visibleAbsences.map((absence) => absence.class_id),
  );
  const activeFilterCount =
    Number(classFilter !== "__all") +
    Number(periodFilter !== "__all");
  const pagination = usePagination(
    filteredAbsences,
    `${query}\u0000${classFilter}\u0000${periodFilter}`,
  );

  const handleAbsenceSeen = async (absenceId: string) => {
    try {
      await markAbsenceSeen(absenceId);
      onRefresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not mark absence as seen.",
      );
    }
  };

  return (
    <View style={styles.stack}>
      <Section title="Absence history">
        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={editingAbsenceId !== null}
          onClear={() => {
            setQuery("");
            setClassFilter("__all");
            setPeriodFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search absences"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All classes", value: "__all" },
              ...data.classes
                .filter(
                  (classRow) =>
                    availableClassIds.has(classRow.id) ||
                    classRow.id === classFilter,
                )
                .map((classRow) => ({
                  label: classRow.name,
                  value: classRow.id,
                })),
            ]}
            label="Class"
            onChange={setClassFilter}
            value={classFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All time", value: "__all" },
              { label: "Last 7 days", value: "last_7_days" },
              { label: "Last 30 days", value: "last_30_days" },
              { label: "This year", value: "this_year" },
            ]}
            label="Date range"
            onChange={(value) => setPeriodFilter(value as PeriodFilter)}
            value={periodFilter}
          />
        </SearchFilterPanel>

        {visibleAbsences.length === 0 ? (
          <EmptyState text="No absences recorded." />
        ) : filteredAbsences.length === 0 ? (
          <EmptyState text="No absences match your search." />
        ) : (
          <>
            {pagination.pageItems.map((absence) => {
              const student = data.students.find(
                (item) => item.id === absence.student_id,
              );
              const canEdit =
                canManage ||
                (profile.role === "teacher" &&
                  absence.teacher_id === profile.id);
              const isUnread =
                profile.role === "parent" &&
                !absenceReadIds.has(absence.id);

              return (
                <Pressable
                  disabled={!isUnread}
                  key={absence.id}
                  onPress={() => void handleAbsenceSeen(absence.id)}
                  style={({ pressed }) => [
                    styles.itemCard,
                    isUnread && styles.itemCardUnread,
                    isUnread && styles.itemCardInteractive,
                    pressed && styles.itemCardPressed,
                  ]}
                >
                  <View style={styles.itemHeader}>
                    <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
                      {student ? studentName(student) : translate("Student")}
                    </Text>
                    <View style={styles.itemBadgeGroup}>
                      {isUnread ? (
                        <View style={styles.unreadPill}>
                          <Text style={styles.unreadPillText}>
                            {translate("New")}
                          </Text>
                        </View>
                      ) : null}
                      <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                        {formatDate(absence.absence_date, language)}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                    {translate("Class")}: {className(data, absence.class_id)}
                  </Text>
                  <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                    {translate("Marked by")}: {profileName(data, absence.teacher_id)}
                  </Text>
                  {absence.notes ? (
                    <Text style={[styles.itemBody, isRTL && styles.rtlText]}>
                      {absence.notes}
                    </Text>
                  ) : null}
                  {editingAbsenceId === absence.id ? (
                    <AbsenceEditForm
                      absence={absence}
                      onCancel={() => setEditingAbsenceId(null)}
                      onRefresh={onRefresh}
                      setNotice={setNotice}
                    />
                  ) : null}
                  {canEdit ? (
                    <View style={styles.recordActions}>
                      <EditButton
                        label="Modify absence"
                        onPress={() =>
                          setEditingAbsenceId((current) =>
                            current === absence.id ? null : absence.id,
                          )
                        }
                      />
                      {canManage ? (
                        <DeleteButton
                          confirmMessage="This absence record will be permanently deleted."
                          label="Delete absence"
                          onConfirm={async () => {
                            const { error } = await supabase
                              .from("student_absences")
                              .delete()
                              .eq("id", absence.id);

                            if (error) {
                              setNotice(error.message);
                              return false;
                            }

                            setNotice("Absence deleted.");
                            onRefresh();
                            return true;
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </Pressable>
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
      </Section>
    </View>
  );
}

function AbsenceEditForm({
  absence,
  onCancel,
  onRefresh,
  setNotice,
}: {
  absence: StudentAbsence;
  onCancel: () => void;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const [absenceDate, setAbsenceDate] = useState(absence.absence_date);
  const [notes, setNotes] = useState(absence.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice("");
    const { error } = await supabase
      .from("student_absences")
      .update({
        absence_date: absenceDate,
        notes: notes.trim() || null,
      })
      .eq("id", absence.id);

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Absence updated.");
    onCancel();
    onRefresh();
    setIsSaving(false);
  };

  return (
    <View style={styles.formBox}>
      <CalendarField
        label="Absence date"
        onChange={setAbsenceDate}
        value={absenceDate}
      />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving..." : "Save changes"}
        onPress={handleSave}
      />
      <SmallButton label="Cancel" onPress={onCancel} />
    </View>
  );
}
