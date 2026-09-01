import { useMemo, useState } from "react";
import { Text, View } from "react-native";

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
import { defaultGradingTypes, gradeScorePresets } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Grade, GradeType, GradingType, Profile } from "../types";
import { isUuid } from "../utils/ids";
import {
  canManageSchool,
  className,
  gradingTypeName,
  isParentOfStudent,
  isStaff,
  matchesSearch,
  profileName,
  studentName,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialClassFilter?: string;
  initialCreateGrade?: boolean;
  initialStudentId?: string;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function GradesScreen({
  data,
  initialClassFilter,
  initialCreateGrade,
  initialStudentId,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const { isRTL, translate } = useLanguage();
  const [showForm, setShowForm] = useState(initialCreateGrade === true);
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const initialStudent = data.students.find(
    (student) => student.id === initialStudentId,
  );
  const [query, setQuery] = useState(
    initialStudent ? studentName(initialStudent) : "",
  );
  const [typeFilter, setTypeFilter] = useState("__all");
  const [classFilter, setClassFilter] = useState(initialClassFilter ?? "__all");
  const gradingTypes =
    data.gradingTypes.length > 0 ? data.gradingTypes : defaultGradingTypes;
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
      visibleGrades
        .filter((grade) => {
          const student = data.students.find(
            (item) => item.id === grade.student_id,
          );

          return (
            (typeFilter === "__all" || grade.grade_type === typeFilter) &&
            (classFilter === "__all" || grade.class_id === classFilter) &&
            matchesSearch(
              query,
              student ? studentName(student) : null,
              className(data, grade.class_id),
              profileName(data, grade.teacher_id),
              grade.grade_type,
              gradingTypeName(data, grade.grade_type, isRTL),
              grade.score,
              grade.evaluation_date,
              grade.notes,
            )
          );
        })
        .sort((left, right) => {
          const leftStudent = data.students.find(
            (student) => student.id === left.student_id,
          );
          const rightStudent = data.students.find(
            (student) => student.id === right.student_id,
          );
          const nameDifference = (leftStudent ? studentName(leftStudent) : "")
            .localeCompare(rightStudent ? studentName(rightStudent) : "");

          if (nameDifference !== 0) {
            return nameDifference;
          }

          const studentDifference = left.student_id.localeCompare(right.student_id);

          if (studentDifference !== 0) {
            return studentDifference;
          }

          return (right.evaluation_date ?? "").localeCompare(
            left.evaluation_date ?? "",
          );
        }),
    [classFilter, data, isRTL, query, typeFilter, visibleGrades],
  );
  const availableClassIds = new Set(visibleGrades.map((grade) => grade.class_id));
  const activeFilterCount =
    Number(typeFilter !== "__all") + Number(classFilter !== "__all");
  const pagination = usePagination(
    filteredGrades,
    `${query}\u0000${typeFilter}\u0000${classFilter}`,
  );

  return (
    <View style={styles.stack}>
      <Section
        title="Grades"
        action={
          isStaff(profile.role) ? (
            <View style={styles.recordActions}>
              <SmallButton
                label={showTypeManager ? "Close types" : "Grading types"}
                onPress={() => {
                  setShowForm(false);
                  setEditingGrade(null);
                  setShowTypeManager((value) => !value);
                }}
              />
              <SmallButton
                label={showForm ? "Close" : "Add grade"}
                onPress={() => {
                  setShowTypeManager(false);
                  setEditingGrade(null);
                  setShowForm((value) => !value);
                }}
              />
            </View>
          ) : undefined
        }
      >
        {showTypeManager ? (
          <GradingTypesManager
            gradingTypes={gradingTypes}
            onRefresh={onRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}
        {showForm ? (
          <GradeForm
            data={data}
            editingGrade={editingGrade}
            initialStudentId={initialStudentId}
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
          collapseFilters={showForm || showTypeManager}
          onClear={() => {
            setQuery("");
            setTypeFilter("__all");
            setClassFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search grades"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...gradingTypes.map((type) => ({
                label: isRTL && type.name_ar ? type.name_ar : type.name_en,
                value: type.id,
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

function GradeForm({
  data,
  editingGrade,
  initialStudentId,
  onCancel,
  onRefresh,
  profile,
  setNotice,
}: {
  data: AppData;
  editingGrade: Grade | null;
  initialStudentId?: string;
  onCancel: () => void;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const { isRTL } = useLanguage();
  const eligibleStudents = data.students.filter(
    (student) => isUuid(student.id) && isUuid(student.class_id),
  );
  const initialStudent = eligibleStudents.find(
    (student) => student.id === initialStudentId,
  );
  const [studentSearch, setStudentSearch] = useState(
    initialStudent ? studentName(initialStudent) : "",
  );
  const [studentId, setStudentId] = useState(
    editingGrade?.student_id ?? initialStudent?.id ?? "",
  );
  const studentChoices = eligibleStudents
    .filter(
      (student) =>
        student.id === studentId ||
        (studentSearch.trim().length > 0 &&
          matchesSearch(
            studentSearch,
            studentName(student),
            className(data, student.class_id),
          )),
    )
    .map((student) => ({
      label: studentName(student),
      value: student.id,
      detail: className(data, student.class_id),
    }));
  const availableGradingTypes = (
    data.gradingTypes.length > 0 ? data.gradingTypes : defaultGradingTypes
  ).filter((type) => type.is_active || type.id === editingGrade?.grade_type);
  const [gradeType, setGradeType] = useState<GradeType>(
    editingGrade?.grade_type ?? availableGradingTypes[0]?.id ?? "",
  );
  const [score, setScore] = useState(editingGrade?.score ?? "");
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
      teacher_id: editingGrade?.teacher_id ?? profile.id,
      grade_type: gradeType,
      score: score.trim(),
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
      <Field
        label="Search students"
        onChangeText={setStudentSearch}
        placeholder="Student name"
        value={studentSearch}
      />
      <ChoiceRow
        choices={studentChoices}
        emptyText={
          eligibleStudents.length === 0
            ? "No students assigned to classes."
            : "Search to select students."
        }
        label="Student"
        onChange={setStudentId}
        value={studentId}
      />
      <ChoiceRow
        choices={availableGradingTypes.map((type) => ({
          label: isRTL && type.name_ar ? type.name_ar : type.name_en,
          value: type.id,
        }))}
        label="Grade type"
        onChange={setGradeType}
        value={gradeType}
      />
      <ChoiceRow
        choices={gradeScorePresets.map((rating) => ({
          label: rating,
          value: rating,
        }))}
        label="Quick rating"
        onChange={setScore}
        value={score}
      />
      <Field
        label="Score or Quran position"
        onChangeText={setScore}
        placeholder="Example: Excellent, 18/20, Al-Baqarah 1-20"
        value={score}
      />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={!studentId || !gradeType || score.trim().length < 1 || isSubmitting}
        label={isSubmitting ? "Saving..." : editingGrade ? "Update grade" : "Save grade"}
        onPress={handleSubmit}
      />
    </View>
  );
}

function GradingTypesManager({
  gradingTypes,
  onRefresh,
  profile,
  setNotice,
}: {
  gradingTypes: GradingType[];
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const { isRTL, translate } = useLanguage();
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const editingType = gradingTypes.find((type) => type.id === editingTypeId);

  const resetForm = () => {
    setEditingTypeId(null);
    setNameEn("");
    setNameAr("");
  };

  const beginEdit = (gradingType: GradingType) => {
    setEditingTypeId(gradingType.id);
    setNameEn(gradingType.name_en);
    setNameAr(gradingType.name_ar ?? "");
  };

  const handleSave = async () => {
    if (nameEn.trim().length < 2) {
      setNotice("Enter a grading type name.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    const payload = {
      name_ar: nameAr.trim() || null,
      name_en: nameEn.trim(),
    };
    const request = editingType
      ? supabase.from("grading_types").update(payload).eq("id", editingType.id)
      : supabase.from("grading_types").insert({
          ...payload,
          created_by: profile.id,
          display_order:
            Math.max(0, ...gradingTypes.map((type) => type.display_order)) + 10,
        });
    const { error } = await request;

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(editingType ? "Grading type updated." : "Grading type created.");
      resetForm();
      onRefresh();
    }

    setIsSaving(false);
  };

  const toggleActive = async (gradingType: GradingType) => {
    setNotice("");
    const { error } = await supabase
      .from("grading_types")
      .update({ is_active: !gradingType.is_active })
      .eq("id", gradingType.id);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(
        gradingType.is_active
          ? "Grading type deactivated."
          : "Grading type activated.",
      );
      onRefresh();
    }
  };

  return (
    <View style={styles.formBox}>
      <Field
        label="Grading type name (English)"
        onChangeText={setNameEn}
        value={nameEn}
      />
      <Field
        label="Grading type name (Arabic)"
        onChangeText={setNameAr}
        value={nameAr}
      />
      <View style={styles.recordActions}>
        <PrimaryButton
          disabled={isSaving}
          label={
            isSaving
              ? "Saving..."
              : editingType
                ? "Update grading type"
                : "Add grading type"
          }
          onPress={handleSave}
        />
        {editingType ? <SmallButton label="Cancel" onPress={resetForm} /> : null}
      </View>

      <View style={styles.stackSmall}>
        {gradingTypes.map((gradingType) => (
          <View key={gradingType.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
                {isRTL && gradingType.name_ar
                  ? gradingType.name_ar
                  : gradingType.name_en}
              </Text>
              <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                {translate(gradingType.is_active ? "Active" : "Inactive")}
              </Text>
            </View>
            <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
              {gradingType.name_en}
              {gradingType.name_ar ? ` / ${gradingType.name_ar}` : ""}
            </Text>
            <View style={styles.recordActions}>
              <EditButton
                label="Modify grading type"
                onPress={() => beginEdit(gradingType)}
              />
              <SmallButton
                label={gradingType.is_active ? "Deactivate" : "Activate"}
                onPress={() => void toggleActive(gradingType)}
              />
              {canManageSchool(profile.role) ? (
                <DeleteButton
                  confirmMessage="This grading type will be permanently deleted. Types already used by grades cannot be deleted; deactivate them instead."
                  label="Delete grading type"
                  onConfirm={async () => {
                    const { error } = await supabase
                      .from("grading_types")
                      .delete()
                      .eq("id", gradingType.id);

                    if (error) {
                      setNotice(error.message);
                      return false;
                    }

                    setNotice("Grading type deleted.");
                    if (editingTypeId === gradingType.id) {
                      resetForm();
                    }
                    onRefresh();
                    return true;
                  }}
                />
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
