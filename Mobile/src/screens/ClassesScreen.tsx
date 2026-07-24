import { useState } from "react";
import { View } from "react-native";

import { ClassCard } from "../components/cards";
import { ClassDetailModal } from "../components/detailModals";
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
import type { AppData, ClassRow, Profile } from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { canManageSchool } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function ClassesScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassRow | null>(null);
  const [editingClass, setEditingClass] = useState<ClassRow | null>(null);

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
        profile={profile}
        setNotice={setNotice}
      />
      <Section
        title="Classes"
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

        {data.classes.length === 0 ? (
          <EmptyState text="No classes found." />
        ) : (
          data.classes.map((classRow) => (
            <ClassCard
              key={classRow.id}
              classRow={classRow}
              data={data}
              onPress={() => setSelectedClass(classRow)}
            />
          ))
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
