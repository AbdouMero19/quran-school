import { useMemo, useState } from "react";
import { View } from "react-native";

import { GradeCard } from "../components/cards";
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
import { gradeTypes } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Grade, GradeType, Profile } from "../types";
import { isUuid } from "../utils/ids";
import {
  canManageSchool,
  className,
  isParentOfStudent,
  isStaff,
  matchesSearch,
  profileName,
  studentName,
  titleCase,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialClassFilter?: string;
  initialStudentFilter?: string;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function GradesScreen({
  data,
  initialClassFilter,
  initialStudentFilter,
  onRefresh,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("__all");
  const [classFilter, setClassFilter] = useState(initialClassFilter ?? "__all");
  const [studentFilter, setStudentFilter] = useState(
    initialStudentFilter ?? "__all",
  );
  const visibleGrades =
    profile.role === "parent"
      ? data.grades.filter((grade) =>
          data.students.some(
            (student) =>
              student.id === grade.student_id &&
              isParentOfStudent(data, student, profile.id),
          ),
        )
      : data.grades;
  const filteredGrades = useMemo(
    () =>
      visibleGrades.filter((grade) => {
        const student = data.students.find((item) => item.id === grade.student_id);

        return (
          (typeFilter === "__all" || grade.grade_type === typeFilter) &&
          (classFilter === "__all" || grade.class_id === classFilter) &&
          (studentFilter === "__all" || grade.student_id === studentFilter) &&
          matchesSearch(
            query,
            student ? studentName(student) : null,
            className(data, grade.class_id),
            profileName(data, grade.teacher_id),
            grade.grade_type,
            titleCase(grade.grade_type),
            grade.score,
            grade.max_score,
            grade.evaluation_date,
            grade.notes,
          )
        );
      }),
    [classFilter, data, query, studentFilter, typeFilter, visibleGrades],
  );
  const availableClassIds = new Set(visibleGrades.map((grade) => grade.class_id));
  const availableStudentIds = new Set(
    visibleGrades.map((grade) => grade.student_id),
  );
  const activeFilterCount =
    Number(typeFilter !== "__all") +
    Number(classFilter !== "__all") +
    Number(studentFilter !== "__all");
  const pagination = usePagination(
    filteredGrades,
    `${query}\u0000${typeFilter}\u0000${classFilter}\u0000${studentFilter}`,
  );

  return (
    <View style={styles.stack}>
      <Section
        title="Grades"
        action={
          isStaff(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "Add grade"}
              onPress={() => {
                setEditingGrade(null);
                setShowForm((value) => !value);
              }}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <GradeForm
            data={data}
            editingGrade={editingGrade}
            key={editingGrade?.id ?? "new-grade"}
            onCancel={() => {
              setEditingGrade(null);
              setShowForm(false);
            }}
            onRefresh={onRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm}
          onClear={() => {
            setQuery("");
            setTypeFilter("__all");
            setClassFilter("__all");
            setStudentFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search grades"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All students", value: "__all" },
              ...data.students
                .filter(
                  (student) =>
                    availableStudentIds.has(student.id) ||
                    student.id === studentFilter,
                )
                .map((student) => ({
                  label: studentName(student),
                  value: student.id,
                  detail: className(data, student.class_id),
                })),
            ]}
            label="Student"
            onChange={setStudentFilter}
            value={studentFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...gradeTypes.map((type) => ({
                label: titleCase(type),
                value: type,
              })),
            ]}
            label="Grade type"
            onChange={setTypeFilter}
            value={typeFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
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
        </SearchFilterPanel>

        {visibleGrades.length === 0 ? (
          <EmptyState text="No grades found." />
        ) : filteredGrades.length === 0 ? (
          <EmptyState text="No grades match your search." />
        ) : (
          <>
            {pagination.pageItems.map((grade) => (
              <View key={grade.id} style={styles.stackSmall}>
                <GradeCard data={data} grade={grade} />
                {canManageSchool(profile.role) ? (
                  <View style={styles.recordActions}>
                    <EditButton
                      label="Modify grade"
                      onPress={() => {
                        setEditingGrade(grade);
                        setShowForm(true);
                      }}
                    />
                    <DeleteButton
                      confirmMessage="This grade will be permanently deleted."
                      label="Delete grade"
                      onConfirm={async () => {
                        const { error } = await supabase
                          .from("grades")
                          .delete()
                          .eq("id", grade.id);

                        if (error) {
                          setNotice(error.message);
                          return false;
                        }

                        setNotice("Grade deleted.");
                        onRefresh();
                        return true;
                      }}
                    />
                  </View>
                ) : null}
              </View>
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

function GradeForm({
  data,
  editingGrade,
  onCancel,
  onRefresh,
  profile,
  setNotice,
}: {
  data: AppData;
  editingGrade: Grade | null;
  onCancel: () => void;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const eligibleStudents = data.students.filter(
    (student) => isUuid(student.id) && isUuid(student.class_id),
  );
  const studentChoices = eligibleStudents.map((student) => ({
    label: studentName(student),
    value: student.id,
    detail: className(data, student.class_id),
  }));
  const [studentId, setStudentId] = useState(
    editingGrade?.student_id ?? studentChoices[0]?.value ?? "",
  );
  const [gradeType, setGradeType] = useState<GradeType>(
    editingGrade?.grade_type ?? "participation",
  );
  const [score, setScore] = useState(editingGrade?.score ?? "");
  const [maxScore, setMaxScore] = useState(
    editingGrade?.max_score ? String(editingGrade.max_score) : "",
  );
  const [notes, setNotes] = useState(editingGrade?.notes ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedStudent = data.students.find((student) => student.id === studentId);

  const handleSubmit = async () => {
    if (!selectedStudent?.class_id || !isUuid(selectedStudent.class_id)) {
      setNotice("Select a real student assigned to a real class.");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    const payload = {
      student_id: selectedStudent.id,
      class_id: selectedStudent.class_id,
      module_id: null,
      teacher_id: editingGrade?.teacher_id ?? profile.id,
      grade_type: gradeType,
      score: score.trim(),
      max_score: maxScore.trim() ? Number(maxScore) : null,
      notes: notes.trim() || null,
    };
    const request = editingGrade
      ? supabase.from("grades").update(payload).eq("id", editingGrade.id)
      : supabase.from("grades").insert(payload);
    const { error } = await request;

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(editingGrade ? "Grade updated." : "Grade created.");
      onCancel();
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <ChoiceRow
        choices={studentChoices}
        emptyText="No students assigned to classes."
        label="Student"
        onChange={setStudentId}
        value={studentId}
      />
      <ChoiceRow
        choices={gradeTypes.map((type) => ({
          label: titleCase(type),
          value: type,
        }))}
        label="Grade type"
        onChange={(value) => setGradeType(value as GradeType)}
        value={gradeType}
      />
      <Field
        label="Score or Quran position"
        onChangeText={setScore}
        placeholder="A, 18/20, Surah Al-Baqarah 1-20"
        value={score}
      />
      <Field
        keyboardType="decimal-pad"
        label="Max score"
        onChangeText={setMaxScore}
        value={maxScore}
      />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={!studentId || score.trim().length < 1 || isSubmitting}
        label={isSubmitting ? "Saving..." : editingGrade ? "Update grade" : "Save grade"}
        onPress={handleSubmit}
      />
    </View>
  );
}
