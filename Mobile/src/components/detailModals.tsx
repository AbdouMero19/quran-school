import type { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { supabase } from "../lib/supabase";
import { sendSchoolNotification } from "../lib/schoolNotifications";
import { markAbsenceSeen } from "../lib/readReceipts";
import { useLanguage } from "../i18n/LanguageContext";
import {
  gradeScorePresets,
  governmentSchoolLevels,
  governmentSchoolLevelLabels,
  normalizeParentRelationship,
  orphanStatuses,
  parentRelationshipLabels,
  parentRelationships,
  parentsMaritalStatusLabels,
  parentsMaritalStatuses,
} from "../constants/school";
import { styles } from "../theme/styles";
import { normalizeAlgerianPhone } from "../utils/phone";
import type {
  AppData,
  ClassRow,
  Grade,
  GradeType,
  GovernmentSchoolLevel,
  OrphanStatus,
  ParentRelationship,
  ParentsMaritalStatus,
  Profile,
  Student,
  StudentAbsence,
  StudentContact,
  StudentGender,
  StudentMedicalInformation,
  StudentStatus,
} from "../types";
import {
  CalendarField,
  ChoiceRow,
  DeleteButton,
  EditButton,
  Field,
  InlineNotice,
  PrimaryButton,
  SmallButton,
} from "./ui";
import {
  canManageSchool,
  className,
  formatDate,
  gradingTypeName,
  hasProfileRole,
  isStaff,
  profileName,
  studentParentIds,
  studentName,
  titleCase,
} from "../utils/school";

const relationshipChoices = parentRelationships.map((relationship) => ({
  label: parentRelationshipLabels[relationship],
  value: relationship,
}));

type DetailModalProps = {
  children: ReactNode;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  subtitle?: string;
  title: string;
  visible: boolean;
};

function DetailModal({
  children,
  hasUnsavedChanges = false,
  onClose,
  subtitle,
  title,
  visible,
}: DetailModalProps) {
  const { isRTL, translate } = useLanguage();
  const [isConfirmingClose, setIsConfirmingClose] = useState(false);

  useEffect(() => {
    if (!visible) {
      setIsConfirmingClose(false);
    }
  }, [visible]);

  const handleCloseRequest = () => {
    if (hasUnsavedChanges) {
      setIsConfirmingClose(true);
      return;
    }

    onClose();
  };

  return (
    <>
      <Modal
        animationType="fade"
        transparent
        visible={visible}
        onRequestClose={handleCloseRequest}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalPanel}>
            <View style={[styles.modalHeader, isRTL && styles.rtlRow]}>
              <View style={styles.modalTitleBlock}>
                <Text style={[styles.modalTitle, isRTL && styles.rtlText]}>
                  {translate(title)}
                </Text>
                {subtitle ? (
                  <Text style={[styles.modalSubtitle, isRTL && styles.rtlText]}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityLabel={translate("Close details")}
                onPress={handleCloseRequest}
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

      <Modal
        animationType="fade"
        onRequestClose={() => setIsConfirmingClose(false)}
        transparent
        visible={isConfirmingClose}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmPanel}>
            <View style={styles.confirmIcon}>
              <Ionicons color="#b42318" name="warning-outline" size={28} />
            </View>
            <Text style={[styles.confirmTitle, isRTL && styles.rtlText]}>
              {translate("Unsaved changes")}
            </Text>
            <Text style={[styles.confirmMessage, isRTL && styles.rtlText]}>
              {translate(
                "Your approval or class changes have not been saved. Close anyway?",
              )}
            </Text>
            <View style={[styles.confirmActions, isRTL && styles.rtlRow]}>
              <Pressable
                onPress={() => setIsConfirmingClose(false)}
                style={styles.confirmCancelButton}
              >
                <Text style={styles.confirmCancelText}>
                  {translate("Keep editing")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setIsConfirmingClose(false);
                  onClose();
                }}
                style={styles.confirmDeleteButton}
              >
                <Ionicons color="#ffffff" name="close-outline" size={17} />
                <Text style={styles.confirmDeleteText}>
                  {translate("Discard changes")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function DetailSection({ children, title }: { children: ReactNode; title: string }) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.detailSection}>
      <Text style={[styles.detailSectionTitle, isRTL && styles.rtlText]}>
        {translate(title)}
      </Text>
      <View style={styles.stackSmall}>{children}</View>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={[styles.detailRow, isRTL && styles.rtlRow]}>
      <Text style={[styles.detailLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      <Text style={[styles.detailValue, isRTL && styles.rtlText]}>{translate(value)}</Text>
    </View>
  );
}

function GradeHistoryItem({
  data,
  grade,
  onDelete,
  onUpdated,
  setNotice,
}: {
  data: AppData;
  grade: Grade;
  onDelete?: () => Promise<boolean>;
  onUpdated?: () => void;
  setNotice?: (message: string) => void;
}) {
  const { isRTL, language, translate } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [gradeType, setGradeType] = useState<GradeType>(grade.grade_type);
  const [score, setScore] = useState(grade.score);
  const [notes, setNotes] = useState(grade.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const student = data.students.find((item) => item.id === grade.student_id);
  const title = className(data, grade.class_id);

  const handleSave = async () => {
    if (!setNotice) {
      return;
    }

    setIsSaving(true);
    const { error } = await supabase
      .from("grades")
      .update({
        grade_type: gradeType,
        score: score.trim(),
        notes: notes.trim() || null,
      })
      .eq("id", grade.id);

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Grade updated.");
    setIsEditing(false);
    onUpdated?.();
    setIsSaving(false);
  };

  return (
    <View style={styles.detailListItem}>
      <View style={styles.itemHeader}>
        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{title}</Text>
        <Text style={styles.scoreText}>{translate(grade.score)}</Text>
      </View>
      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
        {gradingTypeName(data, grade.grade_type, isRTL)} - {className(data, grade.class_id)} -{" "}
        {formatDate(grade.evaluation_date, language)}
      </Text>
      {student ? (
        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
          {translate("Student")}: {studentName(student)}
        </Text>
      ) : null}
      {grade.notes ? (
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{grade.notes}</Text>
      ) : null}
      {onDelete ? (
        <View style={styles.recordActions}>
          <EditButton
            label="Modify grade"
            onPress={() => setIsEditing((current) => !current)}
          />
          <DeleteButton
            confirmMessage="This grade will be permanently deleted."
            label="Delete grade"
            onConfirm={onDelete}
          />
        </View>
      ) : null}
      {isEditing ? (
        <View style={styles.contactDraft}>
          <ChoiceRow
            choices={data.gradingTypes
              .filter((type) => type.is_active || type.id === gradeType)
              .map((type) => ({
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
            disabled={isSaving || !score.trim()}
            label={isSaving ? "Saving..." : "Save changes"}
            onPress={handleSave}
          />
        </View>
      ) : null}
    </View>
  );
}

function todayIsoDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = `${today.getMonth() + 1}`.padStart(2, "0");
  const day = `${today.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function AbsenceHistoryItem({
  absence,
  data,
  isUnread = false,
  onDelete,
  onPress,
  onUpdated,
  setNotice,
}: {
  absence: StudentAbsence;
  data: AppData;
  isUnread?: boolean;
  onDelete?: () => Promise<boolean>;
  onPress?: () => void;
  onUpdated?: () => void;
  setNotice?: (message: string) => void;
}) {
  const { isRTL, language, translate } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [absenceDate, setAbsenceDate] = useState(absence.absence_date);
  const [notes, setNotes] = useState(absence.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!setNotice) {
      return;
    }

    setIsSaving(true);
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
    setIsEditing(false);
    onUpdated?.();
    setIsSaving(false);
  };

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.detailListItem,
        isUnread && styles.itemCardUnread,
        onPress && styles.itemCardInteractive,
        pressed && styles.itemCardPressed,
      ]}
    >
      <View style={styles.itemHeader}>
        <Text style={styles.itemTitle}>
          {formatDate(absence.absence_date, language)}
        </Text>
        <View style={styles.itemBadgeGroup}>
          {isUnread ? (
            <View style={styles.unreadPill}>
              <Text style={styles.unreadPillText}>{translate("New")}</Text>
            </View>
          ) : null}
          <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
            {translate("Absent")}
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
        <Text style={[styles.itemBody, isRTL && styles.rtlText]}>{absence.notes}</Text>
      ) : null}
      {onDelete ? (
        <View style={styles.recordActions}>
          <EditButton
            label="Modify absence"
            onPress={() => setIsEditing((current) => !current)}
          />
          <DeleteButton
            confirmMessage="This absence record will be permanently deleted."
            label="Delete absence"
            onConfirm={onDelete}
          />
        </View>
      ) : null}
      {isEditing ? (
        <View style={styles.contactDraft}>
          <CalendarField
            label="Absence date"
            maxDate={new Date().toISOString().slice(0, 10)}
            onChange={setAbsenceDate}
            value={absenceDate}
          />
          <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
          <PrimaryButton
            disabled={isSaving}
            label={isSaving ? "Saving..." : "Save changes"}
            onPress={handleSave}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

function AbsenceForm({
  onCreated,
  setNotice,
  student,
  teacherId,
}: {
  onCreated: () => void;
  setNotice: (message: string) => void;
  student: Student;
  teacherId: string;
}) {
  const [absenceDate, setAbsenceDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!student.class_id) {
      setNotice("This student needs a class before attendance can be tracked.");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    const { data: createdAbsence, error } = await supabase
      .from("student_absences")
      .insert({
        student_id: student.id,
        class_id: student.class_id,
        teacher_id: teacherId,
        absence_date: absenceDate || todayIsoDate(),
        notes: notes.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      setNotice(error.message);
    } else {
      let noticeMessage = "Absence recorded.";

      if (createdAbsence?.id) {
        try {
          await sendSchoolNotification({
            absenceId: createdAbsence.id,
            type: "absence",
          });
        } catch (notificationError) {
          const message =
            notificationError instanceof Error
              ? notificationError.message
              : "Unknown notification error.";
          noticeMessage += ` Parent notification not sent: ${message}`;
        }
      }

      setAbsenceDate(todayIsoDate());
      setNotes("");
      setNotice(noticeMessage);
      onCreated();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <CalendarField
        label="Absence date"
        maxDate={todayIsoDate()}
        onChange={setAbsenceDate}
        value={absenceDate}
      />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={isSubmitting || !absenceDate}
        label={isSubmitting ? "Saving..." : "Mark absent"}
        onPress={handleSubmit}
      />
    </View>
  );
}

function StudentManagementControls({
  data,
  needsApproval,
  onCompleted,
  onDirtyChange,
  setNotice,
  student,
}: {
  data: AppData;
  needsApproval: boolean;
  onCompleted: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  setNotice: (message: string) => void;
  student: Student;
}) {
  const [classId, setClassId] = useState(student.class_id ?? "");
  const [approvalSelected, setApprovalSelected] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const hasClassChange = classId !== (student.class_id ?? "");
  const hasUnsavedChanges = approvalSelected || hasClassChange;
  const classChoices = [
    { label: "No class", value: "" },
    ...data.classes.map((classRow) => ({
      label: classRow.name,
      value: classRow.id,
      detail: profileName(data, classRow.teacher_id),
    })),
  ];

  useEffect(() => {
    onDirtyChange(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage("");
    setNotice("");

    const { error } = await supabase
      .from("students")
      .update({
        class_id: classId || null,
        ...(approvalSelected ? { status: "active" } : {}),
      })
      .eq("id", student.id);

    if (error) {
      setErrorMessage(error.message);
      setIsSaving(false);
      return;
    }

    onDirtyChange(false);
    setNotice(
      approvalSelected
        ? "Student registration approved."
        : "Class assignment updated.",
    );
    onCompleted();
    setIsSaving(false);
  };

  return (
    <>
      {errorMessage ? <InlineNotice message={errorMessage} tone="danger" /> : null}

      {needsApproval ? (
        <DetailSection title="Registration approval">
          <PrimaryButton
            disabled={isSaving}
            label={
              approvalSelected
                ? "Cancel approval"
                : "Approve student registration"
            }
            onPress={() => setApprovalSelected((current) => !current)}
          />
          {approvalSelected ? (
            <InlineNotice message="Approval selected. It will be applied when you save changes." />
          ) : null}
        </DetailSection>
      ) : null}

      <DetailSection title="Change class">
        <ChoiceRow
          choices={classChoices}
          label="Class"
          onChange={setClassId}
          value={classId}
        />
        <PrimaryButton
          disabled={isSaving || !hasUnsavedChanges}
          label={isSaving ? "Saving..." : "Save changes"}
          onPress={handleSave}
        />
      </DetailSection>
    </>
  );
}

function StudentStatusControls({
  onCompleted,
  onDirtyChange,
  setNotice,
  student,
}: {
  onCompleted: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  setNotice: (message: string) => void;
  student: Student;
}) {
  const initialStatus = (student.status ?? "active") as Exclude<
    StudentStatus,
    "pending"
  >;
  const [status, setStatus] = useState(initialStatus);
  const [isSaving, setIsSaving] = useState(false);
  const hasStatusChange = status !== initialStatus;

  useEffect(() => {
    onDirtyChange(hasStatusChange);
  }, [hasStatusChange, onDirtyChange]);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice("");

    const { error } = await supabase.rpc("update_student_status", {
      target_status: status,
      target_student_id: student.id,
    });

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    onDirtyChange(false);
    setNotice("Student status updated.");
    onCompleted();
    setIsSaving(false);
  };

  return (
    <DetailSection title="Change status">
      <ChoiceRow
        choices={[
          { label: "Active", value: "active" },
          { label: "Inactive", value: "inactive" },
          { label: "Graduated", value: "graduated" },
          { label: "Withdrawn", value: "withdrawn" },
        ]}
        label="Status"
        onChange={(value) =>
          setStatus(value as Exclude<StudentStatus, "pending">)
        }
        value={status}
      />
      <PrimaryButton
        disabled={isSaving || !hasStatusChange}
        label={isSaving ? "Saving..." : "Save status"}
        onPress={() => void handleSave()}
      />
    </DetailSection>
  );
}

function StudentProfileEditForm({
  onSaved,
  setNotice,
  student,
}: {
  onSaved: () => void;
  setNotice: (message: string) => void;
  student: Student;
}) {
  const [firstName, setFirstName] = useState(student.first_name);
  const [lastName, setLastName] = useState(student.last_name);
  const [dateOfBirth, setDateOfBirth] = useState(student.date_of_birth ?? "");
  const [gender, setGender] = useState<StudentGender>(student.gender ?? "male");
  const [governmentSchoolLevel, setGovernmentSchoolLevel] =
    useState<GovernmentSchoolLevel>(student.government_school_level ?? "primary");
  const [orphanStatus, setOrphanStatus] = useState<OrphanStatus>(
    student.orphan_status ?? "not_orphaned",
  );
  const [parentsMaritalStatus, setParentsMaritalStatus] =
    useState<ParentsMaritalStatus>(
      student.parents_marital_status ?? "not_provided",
    );
  const [address, setAddress] = useState(student.address ?? "");
  const [notes, setNotes] = useState(student.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice("");
    const { error } = await supabase
      .from("students")
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        date_of_birth: dateOfBirth || null,
        gender,
        government_school_level: governmentSchoolLevel,
        orphan_status: orphanStatus,
        parents_marital_status: parentsMaritalStatus,
        address: address.trim() || null,
        notes: notes.trim() || null,
      })
      .eq("id", student.id);

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Student updated.");
    onSaved();
    setIsSaving(false);
  };

  return (
    <View style={styles.formBox}>
      <View style={styles.fieldRow}>
        <Field label="First name" onChangeText={setFirstName} value={firstName} />
        <Field label="Last name" onChangeText={setLastName} value={lastName} />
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
      <CalendarField
        label="Date of birth"
        maxDate={new Date().toISOString().slice(0, 10)}
        onChange={setDateOfBirth}
        value={dateOfBirth}
      />
      <ChoiceRow
        choices={governmentSchoolLevels.map((level) => ({
          label: governmentSchoolLevelLabels[level],
          value: level,
        }))}
        label="Government school level"
        onChange={(value) =>
          setGovernmentSchoolLevel(value as GovernmentSchoolLevel)
        }
        value={governmentSchoolLevel}
      />
      <ChoiceRow
        choices={orphanStatuses.map((status) => ({
          label: titleCase(status),
          value: status,
        }))}
        label="Orphan status"
        onChange={(value) => setOrphanStatus(value as OrphanStatus)}
        value={orphanStatus}
      />
      <ChoiceRow
        choices={parentsMaritalStatuses.map((status) => ({
          label: parentsMaritalStatusLabels[status],
          value: status,
        }))}
        label="Parents' situation"
        onChange={(value) =>
          setParentsMaritalStatus(value as ParentsMaritalStatus)
        }
        value={parentsMaritalStatus}
      />
      <Field label="Address" multiline onChangeText={setAddress} value={address} />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={
          isSaving || firstName.trim().length < 2 || lastName.trim().length < 2
        }
        label={isSaving ? "Saving..." : "Save changes"}
        onPress={handleSave}
      />
    </View>
  );
}

function StudentMedicalInformationForm({
  information,
  onSaved,
  setNotice,
  studentId,
}: {
  information: StudentMedicalInformation | null;
  onSaved: () => void;
  setNotice: (message: string) => void;
  studentId: string;
}) {
  const [noMedicalInformation, setNoMedicalInformation] = useState(
    information?.no_medical_information ?? true,
  );
  const [allergies, setAllergies] = useState(information?.allergies ?? "");
  const [chronicConditions, setChronicConditions] = useState(
    information?.chronic_conditions ?? "",
  );
  const [regularMedication, setRegularMedication] = useState(
    information?.regular_medication ?? "",
  );
  const [supportNeeds, setSupportNeeds] = useState(
    information?.support_needs ?? "",
  );
  const [emergencyInstructions, setEmergencyInstructions] = useState(
    information?.emergency_instructions ?? "",
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice("");
    const { error } = await supabase
      .from("student_medical_information")
      .upsert(
        {
          student_id: studentId,
          no_medical_information: noMedicalInformation,
          allergies: noMedicalInformation ? null : allergies.trim() || null,
          chronic_conditions: noMedicalInformation
            ? null
            : chronicConditions.trim() || null,
          regular_medication: noMedicalInformation
            ? null
            : regularMedication.trim() || null,
          support_needs: noMedicalInformation ? null : supportNeeds.trim() || null,
          emergency_instructions: noMedicalInformation
            ? null
            : emergencyInstructions.trim() || null,
        },
        { onConflict: "student_id" },
      );

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Medical information updated.");
    onSaved();
    setIsSaving(false);
  };

  return (
    <View style={styles.formBox}>
      <ChoiceRow
        choices={[
          { label: "No medical information to report", value: "none" },
          { label: "Add medical information", value: "details" },
        ]}
        label="Medical information"
        onChange={(value) => setNoMedicalInformation(value === "none")}
        value={noMedicalInformation ? "none" : "details"}
      />
      {!noMedicalInformation ? (
        <>
          <Field label="Allergies" multiline onChangeText={setAllergies} value={allergies} />
          <Field
            label="Chronic medical conditions"
            multiline
            onChangeText={setChronicConditions}
            value={chronicConditions}
          />
          <Field
            label="Regular medication"
            multiline
            onChangeText={setRegularMedication}
            value={regularMedication}
          />
          <Field
            label="Special educational or accessibility needs"
            multiline
            onChangeText={setSupportNeeds}
            value={supportNeeds}
          />
          <Field
            label="Emergency instructions"
            multiline
            onChangeText={setEmergencyInstructions}
            value={emergencyInstructions}
          />
        </>
      ) : null}
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving..." : "Save medical information"}
        onPress={() => void handleSave()}
      />
    </View>
  );
}

function ParentRelationshipEditForm({
  onSaved,
  parentId,
  relationship: initialRelationship,
  setNotice,
  studentId,
}: {
  onSaved: () => void;
  parentId: string;
  relationship: ParentRelationship;
  setNotice: (message: string) => void;
  studentId: string;
}) {
  const [relationship, setRelationship] =
    useState<ParentRelationship>(initialRelationship);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    const { error } = await supabase.rpc(
      "update_student_parent_relationship",
      {
        target_parent_id: parentId,
        target_relationship: relationship,
        target_student_id: studentId,
      },
    );

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Contact updated.");
    onSaved();
    setIsSaving(false);
  };

  return (
    <View style={styles.contactDraft}>
      <ChoiceRow
        choices={relationshipChoices}
        label="Relationship"
        onChange={(value) => setRelationship(value as ParentRelationship)}
        value={relationship}
      />
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving..." : "Save changes"}
        onPress={handleSave}
      />
    </View>
  );
}

function ContactEditForm({
  contact,
  onSaved,
  setNotice,
}: {
  contact: StudentContact;
  onSaved: () => void;
  setNotice: (message: string) => void;
}) {
  const [fullName, setFullName] = useState(contact.full_name ?? "");
  const [phone, setPhone] = useState(contact.phone_number);
  const [relationship, setRelationship] = useState<ParentRelationship>(
    normalizeParentRelationship(contact.relationship),
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!phone.trim()) {
      setNotice("Enter a contact phone number.");
      return;
    }

    setIsSaving(true);
    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeAlgerianPhone(phone);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Invalid phone number.");
      setIsSaving(false);
      return;
    }
    const { error } = await supabase.rpc("update_student_contact", {
      target_contact_id: contact.id,
      target_full_name: fullName.trim() || null,
      target_phone_number: normalizedPhone,
      target_relationship: relationship,
    });

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("Contact updated.");
    onSaved();
    setIsSaving(false);
  };

  return (
    <View style={styles.contactDraft}>
      <Field label="Contact full name" onChangeText={setFullName} value={fullName} />
      <Field
        keyboardType="phone-pad"
        label="Contact phone"
        onChangeText={setPhone}
        value={phone}
      />
      <ChoiceRow
        choices={relationshipChoices}
        label="Relationship"
        onChange={(value) => setRelationship(value as ParentRelationship)}
        value={relationship}
      />
      <PrimaryButton
        disabled={isSaving}
        label={isSaving ? "Saving..." : "Save changes"}
        onPress={handleSave}
      />
    </View>
  );
}

function ContactManagementForm({
  data,
  isManager,
  onSaved,
  setNotice,
  student,
}: {
  data: AppData;
  isManager: boolean;
  onSaved: () => void;
  setNotice: (message: string) => void;
  student: Student;
}) {
  const { isRTL, translate } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [parentSearch, setParentSearch] = useState("");
  const [selectedParentId, setSelectedParentId] = useState("");
  const [parentRelationship, setParentRelationship] =
    useState<ParentRelationship>("other");
  const [showContactOnly, setShowContactOnly] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactRelationship, setContactRelationship] =
    useState<ParentRelationship>("other");
  const [isSaving, setIsSaving] = useState(false);
  const linkedParentIds = studentParentIds(data, student);
  const availableParents = data.profiles.filter(
    (person) =>
      hasProfileRole(person, "parent") &&
      (person.role_memberships?.find((membership) => membership.role === "parent")
        ?.is_active ?? person.is_active !== false) &&
      !linkedParentIds.includes(person.id),
  );
  const normalizedSearch = parentSearch.trim().toLowerCase();
  const parentChoices = availableParents
    .filter(
      (person) =>
        normalizedSearch &&
        (person.full_name.toLowerCase().includes(normalizedSearch) ||
          person.phone_number?.toLowerCase().includes(normalizedSearch)),
    )
    .map((person) => ({
      detail: person.phone_number ?? "Parent",
      label: person.full_name,
      value: person.id,
    }));

  useEffect(() => {
    setIsOpen(false);
    setIdentifier("");
    setParentSearch("");
    setSelectedParentId("");
    setParentRelationship("other");
    setShowContactOnly(false);
    setContactName("");
    setContactPhone("");
    setContactRelationship("other");
  }, [student.id]);

  const handleLinkedParent = async () => {
    if (isManager && !selectedParentId) {
      setNotice("Search for and select a parent.");
      return;
    }

    if (!isManager && !identifier.trim()) {
      setNotice("Enter the parent's phone number.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    let normalizedIdentifier = identifier.trim();
    if (!isManager) {
      try {
        normalizedIdentifier = normalizeAlgerianPhone(identifier);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Invalid phone number.");
        setIsSaving(false);
        return;
      }
    }
    const request = isManager
      ? supabase.rpc("add_student_parent_contact", {
          target_parent_id: selectedParentId,
          target_relationship: parentRelationship,
          target_student_id: student.id,
        })
      : supabase.rpc("link_secondary_parent_by_phone", {
          target_phone_number: normalizedIdentifier,
          target_relationship: parentRelationship,
          target_student_id: student.id,
        });
    const { data: wasLinked, error } = await request;

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    if (!isManager && wasLinked === false) {
      const missingIdentifier = identifier.trim();
      setContactPhone(missingIdentifier);
      setContactRelationship(parentRelationship);
      setShowContactOnly(true);
      setNotice(
        "No active parent account matched that phone number. You can add that person as a contact-only record below.",
      );
      setIsSaving(false);
      return;
    }

    setIdentifier("");
    setParentSearch("");
    setSelectedParentId("");
    setParentRelationship("other");
    setNotice("Parent contact added.");
    onSaved();
    setIsSaving(false);
  };

  const handleContactOnly = async () => {
    if (!contactPhone.trim()) {
      setNotice("Enter a contact phone number.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeAlgerianPhone(contactPhone);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Invalid phone number.");
      setIsSaving(false);
      return;
    }
    const { error } = await supabase.rpc("add_student_contact", {
      target_full_name: contactName.trim() || null,
      target_phone_number: normalizedPhone,
      target_relationship: contactRelationship,
      target_student_id: student.id,
    });

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setContactName("");
    setContactPhone("");
    setContactRelationship("other");
    setShowContactOnly(false);
    setNotice("Contact added.");
    onSaved();
    setIsSaving(false);
  };

  if (!isOpen) {
    return <PrimaryButton label="Add contact" onPress={() => setIsOpen(true)} />;
  }

  return (
    <View style={styles.formBox}>
      {isManager ? (
        <>
          <Field
            label="Search parent profiles"
            onChangeText={(value) => {
              setParentSearch(value);
              setSelectedParentId("");
            }}
            placeholder="Name or full phone number"
            value={parentSearch}
          />
          {parentChoices.length > 0 ? (
            <ChoiceRow
              choices={parentChoices}
              label="Parent account"
              onChange={setSelectedParentId}
              value={selectedParentId}
            />
          ) : (
            <Text style={[styles.emptyText, isRTL && styles.rtlText]}>
              {translate(
                normalizedSearch
                  ? "No matching parent profiles."
                  : "Search to find a parent.",
              )}
            </Text>
          )}
        </>
      ) : (
        <Field
          keyboardType="phone-pad"
          label="Parent phone number"
          onChangeText={setIdentifier}
          value={identifier}
        />
      )}
      <ChoiceRow
        choices={relationshipChoices}
        label="Relationship"
        onChange={(value) =>
          setParentRelationship(value as ParentRelationship)
        }
        value={parentRelationship}
      />
      <PrimaryButton
        disabled={
          isSaving || (isManager ? !selectedParentId : !identifier.trim())
        }
        label={isSaving ? "Adding..." : "Add parent account"}
        onPress={handleLinkedParent}
      />
      <PrimaryButton
        disabled={isSaving}
        label={showContactOnly ? "Hide contact-only form" : "Add contact-only person"}
        onPress={() => setShowContactOnly((current) => !current)}
      />
      {showContactOnly ? (
        <View style={styles.contactDraft}>
          <Field
            label="Contact full name"
            onChangeText={setContactName}
            value={contactName}
          />
          <Field
            keyboardType="phone-pad"
            label="Contact phone"
            onChangeText={setContactPhone}
            value={contactPhone}
          />
          <ChoiceRow
            choices={relationshipChoices}
            label="Relationship"
            onChange={(value) =>
              setContactRelationship(value as ParentRelationship)
            }
            value={contactRelationship}
          />
          <PrimaryButton
            disabled={isSaving || !contactPhone.trim()}
            label={isSaving ? "Adding..." : "Save contact"}
            onPress={handleContactOnly}
          />
        </View>
      ) : null}
      <PrimaryButton
        disabled={isSaving}
        label="Cancel"
        onPress={() => setIsOpen(false)}
      />
    </View>
  );
}

export function StudentDetailModal({
  data,
  onAddGrade,
  onRefresh,
  onClose,
  onViewAbsences,
  onViewGrades,
  profile,
  setNotice,
  student,
}: {
  data: AppData;
  onAddGrade: (studentId: string) => void;
  onRefresh: () => void;
  onClose: () => void;
  onViewAbsences: (studentId: string) => void;
  onViewGrades: (studentId: string) => void;
  profile: Profile;
  setNotice: (message: string) => void;
  student: Student | null;
}) {
  const { isRTL, language, translate } = useLanguage();
  const [isEditingStudent, setIsEditingStudent] = useState(false);
  const [isEditingMedicalInformation, setIsEditingMedicalInformation] =
    useState(false);
  const [editingParentId, setEditingParentId] = useState<string | null>(null);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [hasUnsavedManagementChanges, setHasUnsavedManagementChanges] =
    useState(false);
  const [hasUnsavedStatusChanges, setHasUnsavedStatusChanges] =
    useState(false);
  useEffect(() => {
    setIsEditingStudent(false);
    setIsEditingMedicalInformation(false);
    setEditingParentId(null);
    setEditingContactId(null);
    setHasUnsavedManagementChanges(false);
    setHasUnsavedStatusChanges(false);
  }, [student?.id]);
  const parents = student
    ? studentParentIds(data, student)
        .map((parentId) => data.profiles.find((person) => person.id === parentId))
        .filter((person): person is Profile => Boolean(person))
    : [];
  const standaloneContacts = student
    ? data.studentContacts.filter((contact) => contact.student_id === student.id)
    : [];
  const classRow = student
    ? data.classes.find((item) => item.id === student.class_id)
    : null;
  const grades = student
    ? data.grades.filter((grade) => grade.student_id === student.id)
    : [];
  const absences = student
    ? data.absences.filter((absence) => absence.student_id === student.id)
    : [];
  const medicalInformation = student
    ? data.studentMedicalInformation.find(
        (information) => information.student_id === student.id,
      ) ?? null
    : null;
  const absenceReadIds = new Set(
    data.absenceReads
      .filter((receipt) => receipt.parent_id === profile.id)
      .map((receipt) => receipt.absence_id),
  );
  const canMarkAbsent =
    Boolean(student?.class_id) &&
    (profile.role === "director" ||
      profile.role === "admin" ||
      (profile.role === "teacher" && classRow?.teacher_id === profile.id));
  const canAddGrade = canMarkAbsent;
  const canManage = canManageSchool(profile.role);
  const canEditStudent =
    canManage || (profile.role === "parent" && student?.parent_id === profile.id);
  const canManageContacts = canEditStudent;
  const linkedParentCount = student ? studentParentIds(data, student).length : 0;
  const contactCount = linkedParentCount + standaloneContacts.length;
  const needsApproval = student?.status === "pending";
  const canChangeStatus = isStaff(profile.role) && !needsApproval;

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
    <DetailModal
      hasUnsavedChanges={
        hasUnsavedManagementChanges || hasUnsavedStatusChanges
      }
      onClose={onClose}
      subtitle={student ? className(data, student.class_id) : undefined}
      title={student ? studentName(student) : "Student"}
      visible={Boolean(student)}
    >
      {student ? (
        <>
          {canEditStudent ? (
            <View style={styles.recordActions}>
              <EditButton
                label="Modify student"
                onPress={() => setIsEditingStudent((current) => !current)}
              />
              <DeleteButton
                confirmMessage="This student will be permanently deleted. Linked records configured for cascading deletion will also be removed."
                label="Delete student"
                onConfirm={async () => {
                  const { error } = await supabase
                    .from("students")
                    .delete()
                    .eq("id", student.id);

                  if (error) {
                    setNotice(error.message);
                    return false;
                  }

                  setNotice("Student deleted.");
                  onClose();
                  onRefresh();
                  return true;
                }}
              />
            </View>
          ) : null}

          {isEditingStudent && canEditStudent ? (
            <StudentProfileEditForm
              onSaved={() => {
                setIsEditingStudent(false);
                onClose();
                onRefresh();
              }}
              setNotice={setNotice}
              student={student}
            />
          ) : null}

          {canManage ? (
            <StudentManagementControls
              data={data}
              needsApproval={needsApproval}
              onCompleted={() => {
                setHasUnsavedManagementChanges(false);
                onClose();
                onRefresh();
              }}
              onDirtyChange={setHasUnsavedManagementChanges}
              setNotice={setNotice}
              student={student}
            />
          ) : null}

          {canChangeStatus ? (
            <StudentStatusControls
              onCompleted={() => {
                setHasUnsavedStatusChanges(false);
                onClose();
                onRefresh();
              }}
              onDirtyChange={setHasUnsavedStatusChanges}
              setNotice={setNotice}
              student={student}
            />
          ) : null}

          <DetailSection title="Student information">
            <DetailRow label="Status" value={titleCase(student.status ?? "active")} />
            <DetailRow label="Gender" value={titleCase(student.gender ?? "unknown")} />
            <DetailRow
              label="Government school level"
              value={
                student.government_school_level
                  ? governmentSchoolLevelLabels[student.government_school_level]
                  : "Not provided"
              }
            />
            <DetailRow
              label="Orphan status"
              value={titleCase(student.orphan_status ?? "not_provided")}
            />
            <DetailRow
              label="Parents' situation"
              value={
                parentsMaritalStatusLabels[
                  student.parents_marital_status ?? "not_provided"
                ]
              }
            />
            <DetailRow label="Class" value={className(data, student.class_id)} />
            <DetailRow
              label="Enrollment"
              value={formatDate(student.enrollment_date, language)}
            />
            <DetailRow
              label="Date of birth"
              value={formatDate(student.date_of_birth, language)}
            />
            {student.address ? (
              <DetailRow label="Address" value={student.address} />
            ) : null}
            {student.notes ? <Text style={styles.itemBody}>{student.notes}</Text> : null}
          </DetailSection>

          <DetailSection title="Medical information">
            {canEditStudent ? (
              <View style={styles.recordActions}>
                <EditButton
                  label="Modify medical information"
                  onPress={() =>
                    setIsEditingMedicalInformation((current) => !current)
                  }
                />
              </View>
            ) : null}
            {isEditingMedicalInformation && canEditStudent ? (
              <StudentMedicalInformationForm
                information={medicalInformation}
                onSaved={() => {
                  setIsEditingMedicalInformation(false);
                  onRefresh();
                }}
                setNotice={setNotice}
                studentId={student.id}
              />
            ) : medicalInformation?.no_medical_information || !medicalInformation ? (
              <Text style={styles.emptyText}>
                {translate("No medical information to report")}
              </Text>
            ) : (
              <>
                <DetailRow
                  label="Allergies"
                  value={medicalInformation.allergies ?? translate("Not provided")}
                />
                <DetailRow
                  label="Chronic medical conditions"
                  value={
                    medicalInformation.chronic_conditions ??
                    translate("Not provided")
                  }
                />
                <DetailRow
                  label="Regular medication"
                  value={
                    medicalInformation.regular_medication ??
                    translate("Not provided")
                  }
                />
                <DetailRow
                  label="Special educational or accessibility needs"
                  value={medicalInformation.support_needs ?? translate("Not provided")}
                />
                <DetailRow
                  label="Emergency instructions"
                  value={
                    medicalInformation.emergency_instructions ??
                    translate("Not provided")
                  }
                />
              </>
            )}
          </DetailSection>

          <DetailSection title="Parent information">
            {canManageContacts ? (
              <>
                {!canManage ? (
                  <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                    {translate("At least one contact must remain for every student.")}
                  </Text>
                ) : null}
                <ContactManagementForm
                  data={data}
                  isManager={canManage}
                  onSaved={onRefresh}
                  setNotice={setNotice}
                  student={student}
                />
              </>
            ) : null}
            {parents.length === 0 && standaloneContacts.length === 0 ? (
              <Text style={styles.emptyText}>{translate("No parent contacts found.")}</Text>
            ) : (
              <>
                {parents.map((parent) => {
                  const link = data.studentParents.find(
                    (item) =>
                      item.student_id === student.id && item.parent_id === parent.id,
                  );
                  const isPrimary = parent.id === student.parent_id || link?.is_primary;
                  const relationship = normalizeParentRelationship(
                    link?.relationship,
                  );
                  const canRemoveParent =
                    canManageContacts &&
                    (canManage ||
                      (contactCount > 1 &&
                        !isPrimary &&
                        !(isPrimary && linkedParentCount < 2)));

                  return (
                    <View key={parent.id} style={styles.detailListItem}>
                      <View style={styles.itemHeader}>
                        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
                          {parent.full_name}
                        </Text>
                        <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                          {translate(isPrimary ? "Primary" : "Secondary")}
                        </Text>
                      </View>
                      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                        {translate("Phone")}: {parent.phone_number ?? translate("No phone")}
                      </Text>
                      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                        {translate("Account")}:{" "}
                        {translate(parent.is_active === false ? "Inactive" : "Active")}
                      </Text>
                      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                        {translate("Relationship")}:{" "}
                        {translate(parentRelationshipLabels[relationship])}
                      </Text>
                      {canManageContacts ? (
                        <View style={styles.recordActions}>
                          <EditButton
                            label="Modify contact"
                            onPress={() =>
                              setEditingParentId((current) =>
                                current === parent.id ? null : parent.id,
                              )
                            }
                          />
                          <DeleteButton
                            confirmMessage="This parent contact will be removed from the student."
                            disabled={!canRemoveParent}
                            label="Delete contact"
                            onConfirm={async () => {
                              const { error } = await supabase.rpc(
                                "remove_student_parent_contact",
                                {
                                  target_parent_id: parent.id,
                                  target_student_id: student.id,
                                },
                              );

                              if (error) {
                                setNotice(error.message);
                                return false;
                              }

                              setNotice("Contact deleted.");
                              onRefresh();
                              return true;
                            }}
                          />
                        </View>
                      ) : null}
                      {canManageContacts && editingParentId === parent.id ? (
                        <ParentRelationshipEditForm
                          onSaved={() => {
                            setEditingParentId(null);
                            onRefresh();
                          }}
                          parentId={parent.id}
                          relationship={relationship}
                          setNotice={setNotice}
                          studentId={student.id}
                        />
                      ) : null}
                    </View>
                  );
                })}
                {standaloneContacts.map((contact) => (
                  <View key={contact.id} style={styles.detailListItem}>
                    <View style={styles.itemHeader}>
                      <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
                        {contact.full_name || translate("Secondary contact")}
                      </Text>
                      <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                        {translate(contact.is_primary ? "Primary" : "Contact only")}
                      </Text>
                    </View>
                    {contact.phone_number ? (
                      <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                        {translate("Phone")}: {contact.phone_number}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                      {translate("Relationship")}:{" "}
                      {translate(
                        parentRelationshipLabels[
                          normalizeParentRelationship(contact.relationship)
                        ],
                      )}
                    </Text>
                    {canManageContacts ? (
                      <View style={styles.recordActions}>
                        <EditButton
                          label="Modify contact"
                          onPress={() =>
                            setEditingContactId((current) =>
                              current === contact.id ? null : contact.id,
                            )
                          }
                        />
                        <DeleteButton
                          confirmMessage="This contact will be permanently deleted."
                          disabled={!canManage && contactCount <= 1}
                          label="Delete contact"
                          onConfirm={async () => {
                            const { error } = await supabase.rpc(
                              "remove_student_contact",
                              { target_contact_id: contact.id },
                            );

                            if (error) {
                              setNotice(error.message);
                              return false;
                            }

                            setNotice("Contact deleted.");
                            onRefresh();
                            return true;
                          }}
                        />
                      </View>
                    ) : null}
                    {canManageContacts && editingContactId === contact.id ? (
                      <ContactEditForm
                        contact={contact}
                        onSaved={() => {
                          setEditingContactId(null);
                          onRefresh();
                        }}
                        setNotice={setNotice}
                      />
                    ) : null}
                  </View>
                ))}
              </>
            )}
          </DetailSection>

          <DetailSection title="Recent grades">
            {grades.length === 0 ? (
              <Text style={styles.emptyText}>{translate("No grades recorded.")}</Text>
            ) : (
              grades.slice(0, 2).map((grade) => (
                <GradeHistoryItem
                  data={data}
                  grade={grade}
                  key={grade.id}
                  onDelete={
                    canManage
                      ? async () => {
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
                        }
                      : undefined
                  }
                  onUpdated={onRefresh}
                  setNotice={canManage ? setNotice : undefined}
                />
              ))
            )}
            <View style={styles.recordActions}>
              {canAddGrade ? (
                <SmallButton
                  label="Add grade"
                  onPress={() => onAddGrade(student.id)}
                />
              ) : null}
              <SmallButton
                label="View all grades"
                onPress={() => onViewGrades(student.id)}
              />
            </View>
          </DetailSection>

          {canMarkAbsent ? (
            <DetailSection title="Attendance">
              <AbsenceForm
                onCreated={onRefresh}
                setNotice={setNotice}
                student={student}
                teacherId={profile.id}
              />
            </DetailSection>
          ) : null}

          <DetailSection title="Recent absences">
            {absences.length === 0 ? (
              <Text style={styles.emptyText}>{translate("No absences recorded.")}</Text>
            ) : (
              absences.slice(0, 2).map((absence) => (
                <AbsenceHistoryItem
                  absence={absence}
                  data={data}
                  isUnread={
                    profile.role === "parent" &&
                    !absenceReadIds.has(absence.id)
                  }
                  key={absence.id}
                  onPress={
                    profile.role === "parent" &&
                    !absenceReadIds.has(absence.id)
                      ? () => void handleAbsenceSeen(absence.id)
                      : undefined
                  }
                  onUpdated={onRefresh}
                  onDelete={
                    canManage
                      ? async () => {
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
                        }
                      : undefined
                  }
                  setNotice={canManage ? setNotice : undefined}
                />
              ))
            )}
            <SmallButton
              label="View absence history"
              onPress={() => onViewAbsences(student.id)}
            />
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
  onEdit,
  onRefresh,
  onViewAnnouncements,
  onViewGrades,
  onViewStudents,
  profile,
  setNotice,
}: {
  classRow: ClassRow | null;
  data: AppData;
  onClose: () => void;
  onEdit: () => void;
  onRefresh: () => void;
  onViewAnnouncements: (classId: string) => void;
  onViewGrades: (classId: string) => void;
  onViewStudents?: (classId: string) => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const { isRTL, translate } = useLanguage();
  const students = classRow
    ? data.students.filter((student) => student.class_id === classRow.id)
    : [];
  const grades = classRow
    ? data.grades.filter((grade) => grade.class_id === classRow.id).slice(0, 2)
    : [];

  return (
    <DetailModal
      onClose={onClose}
      title={classRow?.name ?? "Class"}
      visible={Boolean(classRow)}
    >
      {classRow ? (
        <>
          {canManageSchool(profile.role) ? (
            <View style={styles.recordActions}>
              <EditButton label="Modify class" onPress={onEdit} />
              <DeleteButton
                confirmMessage="This class and its linked schedules will be permanently deleted. Deletion may be blocked while students or grades are assigned."
                label="Delete class"
                onConfirm={async () => {
                  const { error } = await supabase
                    .from("classes")
                    .delete()
                    .eq("id", classRow.id);

                  if (error) {
                    setNotice(error.message);
                    return false;
                  }

                  setNotice("Class deleted.");
                  onClose();
                  onRefresh();
                  return true;
                }}
              />
            </View>
          ) : null}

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

          <View style={styles.classNavigationActions}>
            {onViewStudents ? (
              <Pressable
                onPress={() => onViewStudents(classRow.id)}
                style={[styles.classNavigationButton, isRTL && styles.rtlRow]}
              >
                <Ionicons color="#ffffff" name="people-outline" size={20} />
                <Text style={styles.classNavigationButtonText}>
                  {translate("View students")}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => onViewAnnouncements(classRow.id)}
              style={[styles.classNavigationButton, isRTL && styles.rtlRow]}
            >
              <Ionicons color="#ffffff" name="notifications-outline" size={20} />
              <Text style={styles.classNavigationButtonText}>
                {translate("Class announcements")}
              </Text>
            </Pressable>
          </View>

          {profile.role !== "parent" ? (
            <DetailSection title="Recent grades">
              {grades.length === 0 ? (
                <Text style={styles.emptyText}>{translate("No grades recorded.")}</Text>
              ) : (
                grades.map((grade) => (
                  <GradeHistoryItem data={data} grade={grade} key={grade.id} />
                ))
              )}
              <SmallButton
                label="View all grades"
                onPress={() => onViewGrades(classRow.id)}
              />
            </DetailSection>
          ) : null}
        </>
      ) : null}
    </DetailModal>
  );
}
