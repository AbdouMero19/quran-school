import { useState } from "react";
import { View } from "react-native";

import { GradeCard } from "../components/cards";
import {
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { gradeTypes } from "../constants/school";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Grade, GradeType, Profile } from "../types";
import { isUuid } from "../utils/ids";
import {
  canManageSchool,
  className,
  isParentOfStudent,
  isStaff,
  studentName,
  titleCase,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function GradesScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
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

        {visibleGrades.length === 0 ? (
          <EmptyState text="No grades found." />
        ) : (
          visibleGrades.map((grade) => (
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
          ))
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
