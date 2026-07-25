import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import {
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
import { daysOfWeek } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, ClassSchedule, DayOfWeek, Profile } from "../types";
import { isUuid } from "../utils/ids";
import {
  canManageSchool,
  className,
  isParentOfStudent,
  matchesSearch,
  profileName,
  titleCase,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

const dayOrder = new Map(daysOfWeek.map((day, index) => [day, index]));

const formatTime = (value: string) => value.slice(0, 5);

const sortSchedules = (items: ClassSchedule[]) =>
  [...items].sort((left, right) => {
    const dayDiff =
      (dayOrder.get(left.day_of_week) ?? 0) - (dayOrder.get(right.day_of_week) ?? 0);

    if (dayDiff !== 0) {
      return dayDiff;
    }

    return left.start_time.localeCompare(right.start_time);
  });

export function ScheduleScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ClassSchedule | null>(null);
  const [query, setQuery] = useState("");
  const [dayFilter, setDayFilter] = useState("__all");
  const [classFilter, setClassFilter] = useState("__all");
  const canManage = canManageSchool(profile.role);
  const visibleSchedules = useMemo(() => {
    if (canManage) {
      return sortSchedules(data.schedules);
    }

    if (profile.role === "teacher") {
      const assignedClassIds = new Set(
        data.classes
          .filter((classRow) => classRow.teacher_id === profile.id)
          .map((classRow) => classRow.id),
      );

      return sortSchedules(
        data.schedules.filter((schedule) => assignedClassIds.has(schedule.class_id)),
      );
    }

    if (profile.role === "parent") {
      const childClassIds = new Set(
        data.students
          .filter(
            (student) =>
              isParentOfStudent(data, student, profile.id) && student.class_id,
          )
          .map((student) => student.class_id),
      );

      return sortSchedules(
        data.schedules.filter((schedule) => childClassIds.has(schedule.class_id)),
      );
    }

    return [];
  }, [canManage, data.classes, data.schedules, data.students, profile.id, profile.role]);
  const filteredSchedules = useMemo(
    () =>
      visibleSchedules.filter((schedule) => {
        const classRow = data.classes.find((item) => item.id === schedule.class_id);

        return (
          (dayFilter === "__all" || schedule.day_of_week === dayFilter) &&
          (classFilter === "__all" || schedule.class_id === classFilter) &&
          matchesSearch(
            query,
            className(data, schedule.class_id),
            profileName(data, classRow?.teacher_id ?? null),
            schedule.day_of_week,
            titleCase(schedule.day_of_week),
            schedule.start_time,
            schedule.end_time,
            schedule.location,
            schedule.notes,
          )
        );
      }),
    [classFilter, data, dayFilter, query, visibleSchedules],
  );
  const availableClassIds = new Set(
    visibleSchedules.map((schedule) => schedule.class_id),
  );
  const activeFilterCount =
    Number(dayFilter !== "__all") + Number(classFilter !== "__all");
  const pagination = usePagination(
    filteredSchedules,
    `${query}\u0000${dayFilter}\u0000${classFilter}`,
  );

  const handleCloseForm = () => {
    setEditingSchedule(null);
    setShowForm(false);
  };

  return (
    <View style={styles.stack}>
      <Section
        title="Schedule"
        action={
          canManage ? (
            <SmallButton
              label={showForm ? "Close" : "New"}
              onPress={() => {
                if (showForm) {
                  handleCloseForm();
                } else {
                  setShowForm(true);
                }
              }}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <ScheduleForm
            data={data}
            editingSchedule={editingSchedule}
            key={editingSchedule?.id ?? "new-schedule"}
            onCancel={handleCloseForm}
            onRefresh={onRefresh}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm}
          onClear={() => {
            setQuery("");
            setDayFilter("__all");
            setClassFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search schedule"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...daysOfWeek.map((day) => ({
                label: titleCase(day),
                value: day,
              })),
            ]}
            label="Day"
            onChange={setDayFilter}
            value={dayFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...data.classes
                .filter((classRow) => availableClassIds.has(classRow.id))
                .map((classRow) => ({
                  label: classRow.name,
                  value: classRow.id,
                })),
            ]}
            label="Class"
            onChange={setClassFilter}
            value={classFilter}
          />
        </SearchFilterPanel>

        {visibleSchedules.length === 0 ? (
          <EmptyState text="No schedules found." />
        ) : filteredSchedules.length === 0 ? (
          <EmptyState text="No schedules match your search." />
        ) : (
          <>
            <ScheduleCalendar
              canManage={canManage}
              data={data}
              days={
                dayFilter === "__all"
                  ? daysOfWeek
                  : [dayFilter as DayOfWeek]
              }
              onDelete={async (schedule) => {
                const { error } = await supabase
                  .from("class_schedules")
                  .delete()
                  .eq("id", schedule.id);

                if (error) {
                  setNotice(error.message);
                  return false;
                }

                setNotice("Schedule deleted.");
                onRefresh();
                return true;
              }}
              onEdit={(schedule) => {
                setEditingSchedule(schedule);
                setShowForm(true);
              }}
              schedules={pagination.pageItems}
            />
            <PaginationControls
              currentPage={pagination.currentPage}
              onPageChange={pagination.setPage}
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

function ScheduleCalendar({
  canManage,
  data,
  days,
  onDelete,
  onEdit,
  schedules,
}: {
  canManage: boolean;
  data: AppData;
  days: DayOfWeek[];
  onDelete: (schedule: ClassSchedule) => Promise<boolean>;
  onEdit: (schedule: ClassSchedule) => void;
  schedules: ClassSchedule[];
}) {
  const { isRTL, language, translate } = useLanguage();
  const schedulesByDay = new Map<DayOfWeek, ClassSchedule[]>(
    days.map((day) => [
      day,
      schedules.filter((schedule) => schedule.day_of_week === day),
    ]),
  );

  return (
    <View style={styles.scheduleCalendar}>
      {days.map((day) => {
        const daySchedules = schedulesByDay.get(day) ?? [];

        return (
          <View key={day} style={styles.scheduleDay}>
            <View style={styles.scheduleDayHeader}>
              <Text style={[styles.scheduleDayName, isRTL && styles.rtlText]}>
                {translate(titleCase(day))}
              </Text>
              <Text style={[styles.scheduleDayCount, isRTL && styles.rtlText]}>
                {daySchedules.length === 0
                  ? translate("Free")
                  : language === "ar"
                    ? `${daySchedules.length} حصة`
                    : `${daySchedules.length} class${daySchedules.length === 1 ? "" : "es"}`}
              </Text>
            </View>
            <View style={styles.scheduleEvents}>
              {daySchedules.length === 0 ? (
                <Text style={styles.scheduleEmptySlot}>
                  {translate("No classes scheduled")}
                </Text>
              ) : (
                daySchedules.map((schedule) => (
                  <ScheduleEvent
                    canManage={canManage}
                    data={data}
                    key={schedule.id}
                    onDelete={() => onDelete(schedule)}
                    onEdit={() => onEdit(schedule)}
                    schedule={schedule}
                  />
                ))
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ScheduleEvent({
  canManage,
  data,
  onDelete,
  onEdit,
  schedule,
}: {
  canManage: boolean;
  data: AppData;
  onDelete: () => Promise<boolean>;
  onEdit: () => void;
  schedule: ClassSchedule;
}) {
  const { isRTL, translate } = useLanguage();
  const classRow = data.classes.find((item) => item.id === schedule.class_id);

  return (
    <View style={styles.scheduleEvent}>
      <View style={styles.scheduleEventTimeRail}>
        <Text style={styles.scheduleEventTime}>{formatTime(schedule.start_time)}</Text>
        <View style={styles.scheduleEventLine} />
        <Text style={styles.scheduleEventTime}>{formatTime(schedule.end_time)}</Text>
      </View>
      <View style={styles.scheduleEventBody}>
        <View style={styles.itemHeader}>
          <Text style={[styles.scheduleEventTitle, isRTL && styles.rtlText]}>
            {className(data, schedule.class_id)}
          </Text>
          {canManage ? (
            <View style={styles.recordActions}>
              <EditButton label="Modify schedule" onPress={onEdit} />
              <DeleteButton
                confirmMessage="This schedule entry will be permanently deleted."
                label="Delete schedule"
                onConfirm={onDelete}
              />
            </View>
          ) : null}
        </View>
        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
          {translate("Teacher")}: {profileName(data, classRow?.teacher_id ?? null)}
        </Text>
        {schedule.location ? (
          <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
            {translate("Location")}: {schedule.location}
          </Text>
        ) : null}
        {schedule.notes ? (
          <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{schedule.notes}</Text>
        ) : null}
      </View>
    </View>
  );
}

function ScheduleForm({
  data,
  editingSchedule,
  onCancel,
  onRefresh,
  setNotice,
}: {
  data: AppData;
  editingSchedule: ClassSchedule | null;
  onCancel: () => void;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const classChoices = data.classes.filter((classRow) => isUuid(classRow.id)).map((classRow) => ({
    label: classRow.name,
    value: classRow.id,
    detail: profileName(data, classRow.teacher_id),
  }));
  const [classId, setClassId] = useState(
    editingSchedule?.class_id ?? classChoices[0]?.value ?? "",
  );
  const [day, setDay] = useState<DayOfWeek>(editingSchedule?.day_of_week ?? "saturday");
  const [startTime, setStartTime] = useState(formatTime(editingSchedule?.start_time ?? "09:00"));
  const [endTime, setEndTime] = useState(formatTime(editingSchedule?.end_time ?? "10:00"));
  const [location, setLocation] = useState(editingSchedule?.location ?? "");
  const [notes, setNotes] = useState(editingSchedule?.notes ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = isUuid(classId) && startTime.trim().length >= 4 && endTime.trim().length >= 4;

  const handleSubmit = async () => {
    if (!canSubmit) {
      setNotice("Select a class and enter valid start and end times.");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    const payload = {
      class_id: classId,
      day_of_week: day,
      start_time: startTime.trim(),
      end_time: endTime.trim(),
      location: location.trim() || null,
      notes: notes.trim() || null,
      is_active: true,
    };
    const request = editingSchedule
      ? supabase.from("class_schedules").update(payload).eq("id", editingSchedule.id)
      : supabase.from("class_schedules").insert(payload);
    const { error } = await request;

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(editingSchedule ? "Schedule updated." : "Schedule created.");
      onCancel();
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <ChoiceRow
        choices={classChoices}
        emptyText="No classes available."
        label="Class"
        onChange={setClassId}
        value={classId}
      />
      <ChoiceRow
        choices={daysOfWeek.map((item) => ({
          label: titleCase(item),
          value: item,
        }))}
        label="Day"
        onChange={(value) => setDay(value as DayOfWeek)}
        value={day}
      />
      <View style={styles.fieldRow}>
        <Field
          label="Start time"
          onChangeText={setStartTime}
          placeholder="09:00"
          value={startTime}
        />
        <Field
          label="End time"
          onChangeText={setEndTime}
          placeholder="10:00"
          value={endTime}
        />
      </View>
      <Field label="Location" onChangeText={setLocation} value={location} />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={!canSubmit || isSubmitting}
        label={isSubmitting ? "Saving..." : editingSchedule ? "Update schedule" : "Save schedule"}
        onPress={handleSubmit}
      />
    </View>
  );
}
