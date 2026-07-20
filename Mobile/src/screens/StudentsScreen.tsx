import { useState } from "react";
import { View } from "react-native";

import { StudentCard } from "../components/cards";
import { StudentDetailModal } from "../components/detailModals";
import {
  ChoiceRow,
  EmptyState,
  Field,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Profile, Student, StudentGender } from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { canManageSchool, isParentOfStudent } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function StudentsScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const visibleStudents =
    profile.role === "parent"
      ? data.students.filter((student) => isParentOfStudent(data, student, profile.id))
      : data.students;

  return (
    <View style={styles.stack}>
      <StudentDetailModal
        data={data}
        onRefresh={onRefresh}
        onClose={() => setSelectedStudent(null)}
        profile={profile}
        setNotice={setNotice}
        student={selectedStudent}
      />
      <Section
        title={profile.role === "parent" ? "My children" : "Students"}
        action={
          canManageSchool(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "Register"}
              onPress={() => setShowForm((value) => !value)}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <StudentForm data={data} onRefresh={onRefresh} setNotice={setNotice} />
        ) : null}

        {visibleStudents.length === 0 ? (
          <EmptyState text="No students found." />
        ) : (
          visibleStudents.map((student) => (
            <StudentCard
              key={student.id}
              data={data}
              onPress={() => setSelectedStudent(student)}
              student={student}
            />
          ))
        )}
      </Section>
    </View>
  );
}

function StudentForm({
  data,
  onRefresh,
  setNotice,
}: {
  data: AppData;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const parents = data.profiles.filter(
    (person) => person.role === "parent" && isUuid(person.id),
  );
  const classChoices = data.classes.filter((classRow) => isUuid(classRow.id)).map((classRow) => ({
    label: classRow.name,
    value: classRow.id,
    detail: `${classRow.current_students ?? 0}/${classRow.capacity ?? 0} students`,
  }));
  const parentChoices = parents.map((parent) => ({
    label: parent.full_name,
    value: parent.id,
    detail: parent.phone_number ?? "Parent",
  }));
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<StudentGender>("male");
  const [parentId, setParentId] = useState(parentChoices[0]?.value ?? "");
  const [secondaryParentId, setSecondaryParentId] = useState("");
  const [classId, setClassId] = useState(classChoices[0]?.value ?? "");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit =
    firstName.trim().length > 1 && lastName.trim().length > 1 && isUuid(parentId);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const { data: createdStudent, error } = await supabase
      .from("students")
      .insert({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      gender,
      parent_id: parentId,
      class_id: nullableUuid(classId),
      notes: notes.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      setNotice(error.message);
    } else {
      const links = [
        {
          student_id: createdStudent.id,
          parent_id: parentId,
          relationship: "Primary parent",
          is_primary: true,
        },
      ];

      if (secondaryParentId && secondaryParentId !== parentId) {
        links.push({
          student_id: createdStudent.id,
          parent_id: secondaryParentId,
          relationship: "Secondary contact",
          is_primary: false,
        });
      }

      const { error: linkError } = await supabase.from("student_parents").insert(links);

      if (linkError) {
        setNotice(linkError.message);
        setIsSubmitting(false);
        return;
      }

      setFirstName("");
      setLastName("");
      setNotes("");
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <View style={styles.fieldRow}>
        <Field label="First name" value={firstName} onChangeText={setFirstName} />
        <Field label="Last name" value={lastName} onChangeText={setLastName} />
      </View>

      <ChoiceRow
        choices={[
          { label: "Male", value: "male" },
          { label: "Female", value: "female" },
        ]}
        label="Gender"
        onChange={(value) => setGender(value as StudentGender)}
        value={gender}
      />

      <ChoiceRow
        choices={parentChoices}
        emptyText="No parent profiles available."
        label="Primary parent"
        onChange={setParentId}
        value={parentId}
      />
      <ChoiceRow
        choices={[{ label: "None", value: "" }, ...parentChoices]}
        emptyText="No parent profiles available."
        label="Secondary contact"
        onChange={setSecondaryParentId}
        value={secondaryParentId}
      />

      <ChoiceRow
        choices={classChoices}
        emptyText="No classes available."
        label="Class"
        onChange={setClassId}
        value={classId}
      />

      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={!canSubmit || isSubmitting}
        label={isSubmitting ? "Saving..." : "Save student"}
        onPress={handleSubmit}
      />
    </View>
  );
}
