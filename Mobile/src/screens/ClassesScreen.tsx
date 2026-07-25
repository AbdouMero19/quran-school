import { useMemo, useState } from "react";
import { View } from "react-native";

import { ClassCard } from "../components/cards";
import { ClassDetailModal } from "../components/detailModals";
import {
  ChoiceRow,
  EmptyState,
  Field,
  PaginationControls,
  PrimaryButton,
  SearchFilterPanel,
  Section,
  SmallButton,
} from "../components/ui";
import { usePagination } from "../hooks/usePagination";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, ClassRow, Profile } from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import {
  academicYearName,
  canManageSchool,
  isParentOfStudent,
  matchesSearch,
  profileName,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  onOpenClassAnnouncements: (classId: string) => void;
  onOpenClassGrades: (classId: string) => void;
  onOpenClassStudents: (classId: string) => void;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function ClassesScreen({
  data,
  onOpenClassAnnouncements,
  onOpenClassGrades,
  onOpenClassStudents,
  onRefresh,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassRow | null>(null);
  const [editingClass, setEditingClass] = useState<ClassRow | null>(null);
  const [query, setQuery] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("__all");
  const [statusFilter, setStatusFilter] = useState("__all");
  const visibleClasses = useMemo(() => {
    if (canManageSchool(profile.role)) {
      return data.classes;
    }

    if (profile.role === "teacher") {
      return data.classes.filter(
        (classRow) => classRow.teacher_id === profile.id,
      );
    }

    if (profile.role === "parent") {
      const childClassIds = new Set(
        data.students
          .filter((student) => isParentOfStudent(data, student, profile.id))
          .map((student) => student.class_id),
      );

      return data.classes.filter((classRow) => childClassIds.has(classRow.id));
    }

    return [];
  }, [data, profile.id, profile.role]);
  const filteredClasses = useMemo(
    () =>
      visibleClasses.filter(
        (classRow) =>
          (teacherFilter === "__all" ||
            (teacherFilter === "__unassigned"
              ? !classRow.teacher_id
              : classRow.teacher_id === teacherFilter)) &&
          (statusFilter === "__all" ||
            (statusFilter === "active"
              ? classRow.is_active !== false
              : classRow.is_active === false)) &&
          matchesSearch(
            query,
            classRow.name,
            classRow.description,
            profileName(data, classRow.teacher_id),
            academicYearName(data, classRow.academic_year_id),
            classRow.capacity,
            classRow.current_students,
          ),
      ),
    [data, query, statusFilter, teacherFilter, visibleClasses],
  );
  const activeFilterCount =
    Number(teacherFilter !== "__all") + Number(statusFilter !== "__all");
  const pagination = usePagination(
    filteredClasses,
    `${query}\u0000${teacherFilter}\u0000${statusFilter}`,
  );

  return (
    <View style={styles.stack}>
      <ClassDetailModal
        classRow={selectedClass}
        data={data}
        onClose={() => setSelectedClass(null)}
        onEdit={() => {
          setEditingClass(selectedClass);
          setSelectedClass(null);
          setShowForm(true);
        }}
        onRefresh={onRefresh}
        onViewGrades={(classId) => {
          setSelectedClass(null);
          onOpenClassGrades(classId);
        }}
        onViewAnnouncements={(classId) => {
          setSelectedClass(null);
          onOpenClassAnnouncements(classId);
        }}
        onViewStudents={
          profile.role === "parent"
            ? undefined
            : (classId) => {
                setSelectedClass(null);
                onOpenClassStudents(classId);
              }
        }
        profile={profile}
        setNotice={setNotice}
      />
      <Section
        title={canManageSchool(profile.role) ? "Classes" : "My classes"}
        action={
          canManageSchool(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "New class"}
              onPress={() => {
                setEditingClass(null);
                setShowForm((value) => !value);
              }}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <ClassForm
            data={data}
            editingClass={editingClass}
            key={editingClass?.id ?? "new-class"}
            onCancel={() => {
              setEditingClass(null);
              setShowForm(false);
            }}
            onRefresh={onRefresh}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm}
          onClear={() => {
            setQuery("");
            setTeacherFilter("__all");
            setStatusFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search classes"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              { label: "Unassigned", value: "__unassigned" },
              ...data.profiles
                .filter((person) => person.role === "teacher")
                .map((teacher) => ({
                  label: teacher.full_name,
                  value: teacher.id,
                })),
            ]}
            label="Teacher"
            onChange={setTeacherFilter}
            value={teacherFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
            ]}
            label="Status"
            onChange={setStatusFilter}
            value={statusFilter}
          />
        </SearchFilterPanel>

        {visibleClasses.length === 0 ? (
          <EmptyState
            text={
              profile.role === "parent"
                ? "No classes found for your children."
                : profile.role === "teacher"
                  ? "No classes assigned to you."
                  : "No classes found."
            }
          />
        ) : filteredClasses.length === 0 ? (
          <EmptyState text="No classes match your search." />
        ) : (
          <>
            {pagination.pageItems.map((classRow) => (
              <ClassCard
                key={classRow.id}
                classRow={classRow}
                data={data}
                onPress={() => setSelectedClass(classRow)}
              />
            ))}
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

function ClassForm({
  data,
  editingClass,
  onCancel,
  onRefresh,
  setNotice,
}: {
  data: AppData;
  editingClass: ClassRow | null;
  onCancel: () => void;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const teachers = data.profiles.filter(
    (person) => person.role === "teacher" && isUuid(person.id),
  );
  const activeYear =
    data.academicYears.find((year) => year.is_active && isUuid(year.id)) ??
    data.academicYears.find((year) => isUuid(year.id));
  const teacherChoices = teachers.map((teacher) => ({
    label: teacher.full_name,
    value: teacher.id,
    detail: "Teacher",
  }));
  const yearChoices = data.academicYears.filter((year) => isUuid(year.id)).map((year) => ({
    label: year.name,
    value: year.id,
    detail: year.is_active ? "Active year" : "Academic year",
  }));
  const [name, setName] = useState(editingClass?.name ?? "");
  const [capacity, setCapacity] = useState(String(editingClass?.capacity ?? 30));
  const [description, setDescription] = useState(editingClass?.description ?? "");
  const [teacherId, setTeacherId] = useState(
    editingClass?.teacher_id ?? teacherChoices[0]?.value ?? "",
  );
  const [academicYearId, setAcademicYearId] = useState(
    editingClass?.academic_year_id ?? activeYear?.id ?? "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const payload = {
      name: name.trim(),
      capacity: Number.parseInt(capacity, 10) || 30,
      description: description.trim() || null,
      teacher_id: nullableUuid(teacherId),
      academic_year_id: nullableUuid(academicYearId),
    };
    const request = editingClass
      ? supabase.from("classes").update(payload).eq("id", editingClass.id)
      : supabase.from("classes").insert(payload);
    const { error } = await request;

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(editingClass ? "Class updated." : "Class created.");
      onCancel();
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <Field label="Class name" value={name} onChangeText={setName} />
      <Field
        keyboardType="number-pad"
        label="Capacity"
        onChangeText={setCapacity}
        value={capacity}
      />
      <ChoiceRow
        choices={teacherChoices}
        emptyText="No teacher profiles available."
        label="Teacher"
        onChange={setTeacherId}
        value={teacherId}
      />
      <ChoiceRow
        choices={yearChoices}
        emptyText="No academic years available."
        label="Academic year"
        onChange={setAcademicYearId}
        value={academicYearId}
      />
      <Field
        label="Description"
        multiline
        onChangeText={setDescription}
        value={description}
      />
      <PrimaryButton
        disabled={name.trim().length < 2 || isSubmitting}
        label={isSubmitting ? "Saving..." : editingClass ? "Update class" : "Save class"}
        onPress={handleSubmit}
      />
    </View>
  );
}
