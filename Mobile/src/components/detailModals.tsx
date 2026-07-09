import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { styles } from "../theme/styles";
import type { AppData, ClassRow, Grade, Module, Student } from "../types";
import {
  academicYearName,
  className,
  formatDate,
  profileName,
  studentName,
  titleCase,
} from "../utils/school";

type DetailModalProps = {
  children: ReactNode;
  onClose: () => void;
  subtitle?: string;
  title: string;
  visible: boolean;
};

function DetailModal({ children, onClose, subtitle, title, visible }: DetailModalProps) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalPanel}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleBlock}>
              <Text style={styles.modalTitle}>{title}</Text>
              {subtitle ? <Text style={styles.modalSubtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable
              accessibilityLabel="Close details"
              onPress={onClose}
              style={styles.modalCloseButton}
            >
              <Text style={styles.modalCloseText}>X</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function DetailSection({ children, title }: { children: ReactNode; title: string }) {
  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>{title}</Text>
      <View style={styles.stackSmall}>{children}</View>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function GradeHistoryItem({ data, grade }: { data: AppData; grade: Grade }) {
  const moduleRow = data.modules.find((item) => item.id === grade.module_id);
  const student = data.students.find((item) => item.id === grade.student_id);
  const maxScore = grade.max_score ? ` / ${grade.max_score}` : "";
  const title = moduleRow?.name ?? (student ? studentName(student) : "Grade");

  return (
    <View style={styles.detailListItem}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.scoreText}>
          {grade.score}
          {maxScore}
        </Text>
      </View>
      <Text style={styles.itemMeta}>
        {titleCase(grade.grade_type)} - {className(data, grade.class_id)} -{" "}
        {formatDate(grade.evaluation_date)}
      </Text>
      {student ? <Text style={styles.itemMeta}>Student: {studentName(student)}</Text> : null}
      {grade.notes ? <Text style={styles.itemBody}>{grade.notes}</Text> : null}
    </View>
  );
}

export function StudentDetailModal({
  data,
  onClose,
  student,
}: {
  data: AppData;
  onClose: () => void;
  student: Student | null;
}) {
  const parent = student
    ? data.profiles.find((person) => person.id === student.parent_id)
    : null;
  const grades = student
    ? data.grades.filter((grade) => grade.student_id === student.id)
    : [];

  return (
    <DetailModal
      onClose={onClose}
      subtitle={student ? className(data, student.class_id) : undefined}
      title={student ? studentName(student) : "Student"}
      visible={Boolean(student)}
    >
      {student ? (
        <>
          <DetailSection title="Student information">
            <DetailRow label="Status" value={titleCase(student.status ?? "active")} />
            <DetailRow label="Gender" value={titleCase(student.gender ?? "unknown")} />
            <DetailRow label="Class" value={className(data, student.class_id)} />
            <DetailRow label="Enrollment" value={formatDate(student.enrollment_date)} />
            <DetailRow label="Date of birth" value={formatDate(student.date_of_birth)} />
            {student.notes ? <Text style={styles.itemBody}>{student.notes}</Text> : null}
          </DetailSection>

          <DetailSection title="Parent information">
            <DetailRow label="Name" value={parent?.full_name ?? "Parent"} />
            <DetailRow label="Phone" value={parent?.phone_number ?? "No phone"} />
            <DetailRow
              label="Account"
              value={parent?.is_active === false ? "Inactive" : "Active"}
            />
          </DetailSection>

          <DetailSection title="Grade history">
            {grades.length === 0 ? (
              <Text style={styles.emptyText}>No grades recorded.</Text>
            ) : (
              grades.map((grade) => (
                <GradeHistoryItem data={data} grade={grade} key={grade.id} />
              ))
            )}
          </DetailSection>
        </>
      ) : null}
    </DetailModal>
  );
}

export function ClassDetailModal({
  classRow,
  data,
  onClose,
}: {
  classRow: ClassRow | null;
  data: AppData;
  onClose: () => void;
}) {
  const students = classRow
    ? data.students.filter((student) => student.class_id === classRow.id)
    : [];
  const grades = classRow
    ? data.grades.filter((grade) => grade.class_id === classRow.id).slice(0, 8)
    : [];

  return (
    <DetailModal
      onClose={onClose}
      subtitle={classRow ? academicYearName(data, classRow.academic_year_id) : undefined}
      title={classRow?.name ?? "Class"}
      visible={Boolean(classRow)}
    >
      {classRow ? (
        <>
          <DetailSection title="Class information">
            <DetailRow label="Teacher" value={profileName(data, classRow.teacher_id)} />
            <DetailRow
              label="Students"
              value={`${classRow.current_students ?? students.length}/${classRow.capacity ?? 0}`}
            />
            <DetailRow
              label="Status"
              value={classRow.is_active === false ? "Inactive" : "Active"}
            />
            {classRow.description ? (
              <Text style={styles.itemBody}>{classRow.description}</Text>
            ) : null}
          </DetailSection>

          <DetailSection title="Roster">
            {students.length === 0 ? (
              <Text style={styles.emptyText}>No students assigned.</Text>
            ) : (
              students.map((student) => (
                <DetailRow
                  key={student.id}
                  label={studentName(student)}
                  value={profileName(data, student.parent_id)}
                />
              ))
            )}
          </DetailSection>

          <DetailSection title="Recent grades">
            {grades.length === 0 ? (
              <Text style={styles.emptyText}>No grades recorded.</Text>
            ) : (
              grades.map((grade) => (
                <GradeHistoryItem data={data} grade={grade} key={grade.id} />
              ))
            )}
          </DetailSection>
        </>
      ) : null}
    </DetailModal>
  );
}

export function ModuleDetailModal({
  data,
  moduleRow,
  onClose,
}: {
  data: AppData;
  moduleRow: Module | null;
  onClose: () => void;
}) {
  const grades = moduleRow
    ? data.grades.filter((grade) => grade.module_id === moduleRow.id)
    : [];
  const assessedStudentCount = new Set(grades.map((grade) => grade.student_id)).size;

  return (
    <DetailModal
      onClose={onClose}
      subtitle={moduleRow?.code}
      title={moduleRow?.name ?? "Module"}
      visible={Boolean(moduleRow)}
    >
      {moduleRow ? (
        <>
          <DetailSection title="Module information">
            <DetailRow label="Code" value={moduleRow.code} />
            <DetailRow label="Grades recorded" value={String(grades.length)} />
            <DetailRow label="Students assessed" value={String(assessedStudentCount)} />
            {moduleRow.description ? (
              <Text style={styles.itemBody}>{moduleRow.description}</Text>
            ) : null}
          </DetailSection>

          <DetailSection title="Recent grades">
            {grades.length === 0 ? (
              <Text style={styles.emptyText}>No grades recorded.</Text>
            ) : (
              grades.slice(0, 10).map((grade) => (
                <GradeHistoryItem data={data} grade={grade} key={grade.id} />
              ))
            )}
          </DetailSection>
        </>
      ) : null}
    </DetailModal>
  );
}
