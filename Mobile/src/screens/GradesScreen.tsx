import { useState } from "react";
import { View } from "react-native";

import { GradeCard } from "../components/cards";
import {
  ChoiceRow,
  EmptyState,
  Field,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { gradeTypes } from "../constants/school";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, GradeType, Profile } from "../types";
import { isUuid } from "../utils/ids";
import { className, isStaff, studentName, titleCase } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function GradesScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const visibleGrades =
    profile.role === "parent"
      ? data.grades.filter((grade) =>
          data.students.some(
            (student) =>
              student.id === grade.student_id && student.parent_id === profile.id,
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
              onPress={() => setShowForm((value) => !value)}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <GradeForm
            data={data}
            onRefresh={onRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}

        {visibleGrades.length === 0 ? (
          <EmptyState text="No grades found." />
        ) : (
          visibleGrades.map((grade) => (
            <GradeCard key={grade.id} data={data} grade={grade} />
          ))
        )}
      </Section>
    </View>
  );
}

function GradeForm({
  data,
  onRefresh,
  profile,
  setNotice,
}: {
  data: AppData;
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
  const moduleChoices = data.modules.filter((moduleRow) => isUuid(moduleRow.id)).map((moduleRow) => ({
    label: moduleRow.name,
    value: moduleRow.id,
    detail: moduleRow.code,
  }));
  const [studentId, setStudentId] = useState(studentChoices[0]?.value ?? "");
  const [moduleId, setModuleId] = useState(moduleChoices[0]?.value ?? "");
  const [gradeType, setGradeType] = useState<GradeType>("participation");
  const [score, setScore] = useState("");
  const [maxScore, setMaxScore] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedStudent = data.students.find((student) => student.id === studentId);

  const handleSubmit = async () => {
    if (!selectedStudent?.class_id || !isUuid(selectedStudent.class_id)) {
      setNotice("Select a real student assigned to a real class.");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    const { error } = await supabase.from("grades").insert({
      student_id: selectedStudent.id,
      class_id: selectedStudent.class_id,
      module_id: moduleId,
      teacher_id: profile.id,
      grade_type: gradeType,
      score: score.trim(),
      max_score: maxScore.trim() ? Number(maxScore) : null,
      notes: notes.trim() || null,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setScore("");
      setMaxScore("");
      setNotes("");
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
        choices={moduleChoices}
        emptyText="No modules available."
        label="Module"
        onChange={setModuleId}
        value={moduleId}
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
        disabled={!studentId || !moduleId || score.trim().length < 1 || isSubmitting}
        label={isSubmitting ? "Saving..." : "Save grade"}
        onPress={handleSubmit}
      />
    </View>
  );
}
