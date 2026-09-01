import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Alert, BackHandler, Pressable, Text, View } from "react-native";

import { StudentCard } from "../components/cards";
import { StudentDetailModal } from "../components/detailModals";
import { StudentRegistrationForm } from "../components/StudentRegistrationForm";
import {
  CalendarField,
  ChoiceRow,
  EmptyState,
  Field,
  InlineNotice,
  MultiChoiceRow,
  PaginationControls,
  PrimaryButton,
  SearchFilterPanel,
  Section,
  SmallButton,
} from "../components/ui";
import {
  parentRelationshipLabels,
  parentRelationships,
} from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import { exportStudentsToExcel } from "../lib/studentExport";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type {
  AppData,
  ParentRelationship,
  Profile,
  Student,
  StudentGender,
} from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { normalizeAlgerianPhone } from "../utils/phone";
import {
  canManageSchool,
  className,
  hasProfileRole,
  isParentOfStudent,
  matchesSearch,
  studentName,
  studentParentNames,
  titleCase,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialClassFilter?: string;
  onAddStudentGrade: (studentId: string) => void;
  onCreateParent: () => void;
  onOpenStudentAbsences: (studentId: string) => void;
  onOpenStudentGrades: (studentId: string) => void;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

type ContactDraft = {
  id: string;
  fullName: string;
  phone: string;
  relationship: ParentRelationship;
};

type MissingParentSuggestion = {
  identifier: string;
};

let nextContactDraftId = 0;

const relationshipChoices = parentRelationships.map((relationship) => ({
  label: parentRelationshipLabels[relationship],
  value: relationship,
}));

function createContactDraft(
  identifier = "",
  relationship: ParentRelationship = "other",
): ContactDraft {
  nextContactDraftId += 1;

  return {
    id: `contact-${Date.now()}-${nextContactDraftId}`,
    fullName: "",
    phone: identifier.trim(),
    relationship,
  };
}

function normalizeContactIdentifier(value: string) {
  return value.trim().replace(/[^0-9+]/g, "");
}

export function StudentsScreen({
  data,
  initialClassFilter,
  onAddStudentGrade,
  onCreateParent,
  onOpenStudentAbsences,
  onOpenStudentGrades,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const { translate } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [studentFormDirty, setStudentFormDirty] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("__all");
  const [classFilter, setClassFilter] = useState(initialClassFilter ?? "__all");
  const [isExporting, setIsExporting] = useState(false);
  const canRegister = profile.role === "parent" || canManageSchool(profile.role);
  const canExport = profile.role !== "student";
  const visibleStudents =
    profile.role === "parent"
      ? data.students.filter((student) => isParentOfStudent(data, student, profile.id))
      : profile.role === "student"
        ? data.students.filter((student) => student.profile_id === profile.id)
        : data.students;
  const filteredStudents = useMemo(
    () =>
      visibleStudents.filter(
        (student) =>
          (statusFilter === "__all" ||
            (student.status ?? "active") === statusFilter) &&
          (classFilter === "__all" ||
            (classFilter === "__unassigned"
              ? !student.class_id
              : student.class_id === classFilter)) &&
          matchesSearch(
            query,
            studentName(student),
            className(data, student.class_id),
            studentParentNames(data, student),
            student.date_of_birth,
            student.gender,
            student.government_school_level,
            student.orphan_status,
            student.parents_marital_status,
            student.address,
            student.status,
            student.notes,
          ),
      ),
    [classFilter, data, query, statusFilter, visibleStudents],
  );
  const activeFilterCount =
    Number(statusFilter !== "__all") + Number(classFilter !== "__all");
  const pagination = usePagination(
    filteredStudents,
    `${query}\u0000${statusFilter}\u0000${classFilter}`,
  );
  const handleExport = async () => {
    if (isExporting || filteredStudents.length === 0) {
      return;
    }

    setIsExporting(true);
    setNotice("");

    try {
      const fileName = await exportStudentsToExcel(data, filteredStudents);
      setNotice(
        `${filteredStudents.length} students exported to ${fileName}.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not create the Excel file.",
      );
    } finally {
      setIsExporting(false);
    }
  };
  const closeRegistrationForm = () => {
    if (!studentFormDirty) {
      setShowForm(false);
      return;
    }

    Alert.alert(
      translate("Discard registration?"),
      translate("Your unsaved registration changes will be lost."),
      [
        { text: translate("Cancel"), style: "cancel" },
        {
          text: translate("Discard"),
          style: "destructive",
          onPress: () => {
            setStudentFormDirty(false);
            setShowForm(false);
          },
        },
      ],
    );
  };

  useEffect(() => {
    if (!showForm) {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        closeRegistrationForm();
        return true;
      },
    );

    return () => subscription.remove();
  }, [showForm, studentFormDirty, translate]);

  return (
    <View style={styles.stack}>
      <StudentDetailModal
        data={data}
        onAddGrade={(studentId) => {
          setSelectedStudent(null);
          onAddStudentGrade(studentId);
        }}
        onRefresh={onRefresh}
        onClose={() => setSelectedStudent(null)}
        onViewAbsences={(studentId) => {
          setSelectedStudent(null);
          onOpenStudentAbsences(studentId);
        }}
        onViewGrades={(studentId) => {
          setSelectedStudent(null);
          onOpenStudentGrades(studentId);
        }}
        profile={profile}
        setNotice={setNotice}
        student={selectedStudent}
      />
      <Section
        title={
          profile.role === "parent"
            ? "My students"
            : profile.role === "student"
              ? "My student profile"
              : "Students"
        }
        action={
          canExport || canRegister ? <View style={styles.studentSectionActions}>
            {canExport ? (
            <Pressable
              accessibilityLabel={translate("Export students to Excel")}
              accessibilityRole="button"
              accessibilityState={{
                busy: isExporting,
                disabled: filteredStudents.length === 0,
              }}
              disabled={isExporting || filteredStudents.length === 0}
              onPress={() => void handleExport()}
              style={[
                styles.excelExportButton,
                (isExporting || filteredStudents.length === 0) &&
                  styles.buttonDisabled,
              ]}
            >
              <Ionicons color="#ffffff" name="download-outline" size={17} />
              <Text style={styles.excelExportButtonText}>
                {translate(isExporting ? "Exporting..." : "Export Excel")}
              </Text>
            </Pressable>
            ) : null}
            {canRegister ? (
              <SmallButton
                label={showForm ? "Close" : "Register student"}
                onPress={() => {
                  if (showForm) {
                    closeRegistrationForm();
                  } else {
                    setStudentFormDirty(false);
                    setShowForm(true);
                  }
                }}
              />
            ) : null}
          </View> : undefined
        }
      >
        {showForm ? (
          <StudentRegistrationForm
            data={data}
            onCompleted={() => {
              setStudentFormDirty(false);
              setShowForm(false);
            }}
            onCreateParent={onCreateParent}
            onDirtyChange={setStudentFormDirty}
            onRefresh={onRefresh}
            onScrollToTop={onScrollToTop}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm || selectedStudent !== null}
          onClear={() => {
            setQuery("");
            setStatusFilter("__all");
            setClassFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search students"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...["active", "pending", "inactive", "graduated", "withdrawn"].map(
                (status) => ({ label: titleCase(status), value: status }),
              ),
            ]}
            label="Status"
            onChange={setStatusFilter}
            value={statusFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              { label: "Unassigned", value: "__unassigned" },
              ...data.classes.map((classRow) => ({
                label: classRow.name,
                value: classRow.id,
              })),
            ]}
            label="Class"
            onChange={setClassFilter}
            value={classFilter}
          />
        </SearchFilterPanel>

        {visibleStudents.length === 0 ? (
          <EmptyState
            text={
              profile.role === "parent"
                ? "No students registered yet."
                : profile.role === "student"
                  ? "No student profile is linked to this account."
                  : "No students found."
            }
          />
        ) : filteredStudents.length === 0 ? (
          <EmptyState text="No students match your search." />
        ) : (
          <>
            {pagination.pageItems.map((student) => (
              <StudentCard
                key={student.id}
                data={data}
                onPress={() => setSelectedStudent(student)}
                student={student}
              />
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

function StudentForm({
  data,
  onCreateParent,
  onRefresh,
  profile,
  setNotice,
}: Pick<
  ScreenProps,
  "data" | "onCreateParent" | "onRefresh" | "profile" | "setNotice"
>) {
  const { isRTL, translate } = useLanguage();
  const isParentRegistration = profile.role === "parent";
  const parents = data.profiles.filter(
    (person) =>
      hasProfileRole(person, "parent") &&
      (person.role_memberships?.find((membership) => membership.role === "parent")
        ?.is_active ?? person.is_active !== false) &&
      isUuid(person.id),
  );
  const classChoices = data.classes
    .filter((classRow) => isUuid(classRow.id))
    .map((classRow) => ({
      label: classRow.name,
      value: classRow.id,
      detail: `${classRow.current_students ?? 0}/${classRow.capacity ?? 0} students`,
    }));
  const parentChoices = parents.map((parent) => ({
    label: parent.full_name,
    value: parent.id,
    detail: parent.phone_number ?? "Parent",
  }));
  const initialParentId = isParentRegistration
    ? profile.id
    : parentChoices[0]?.value ?? "";
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<StudentGender>("male");
  const [parentId, setParentId] = useState(initialParentId);
  const [primaryParentRelationship, setPrimaryParentRelationship] =
    useState<ParentRelationship>("other");
  const [secondaryParentIds, setSecondaryParentIds] = useState<string[]>([]);
  const [secondaryParentRelationships, setSecondaryParentRelationships] =
    useState<Record<string, ParentRelationship>>({});
  const [primaryParentSearch, setPrimaryParentSearch] = useState("");
  const [secondaryParentSearch, setSecondaryParentSearch] = useState("");
  const [existingParentIdentifier, setExistingParentIdentifier] = useState("");
  const [existingParentRelationship, setExistingParentRelationship] =
    useState<ParentRelationship>("other");
  const [showContactMenu, setShowContactMenu] = useState(false);
  const [showExistingParentForm, setShowExistingParentForm] = useState(false);
  const [showManagerParentSearch, setShowManagerParentSearch] = useState(false);
  const [classId, setClassId] = useState("");
  const [contactDrafts, setContactDrafts] = useState<ContactDraft[]>([]);
  const [missingParentSuggestion, setMissingParentSuggestion] =
    useState<MissingParentSuggestion | null>(null);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit =
    firstName.trim().length > 1 &&
    lastName.trim().length > 1 &&
    isUuid(parentId);
  const filterParents = (query: string) => {
    const normalizedQuery = query.trim().toLowerCase();

    return parentChoices.filter(
      (choice) =>
        choice.label.toLowerCase().includes(normalizedQuery) ||
        choice.detail?.toLowerCase().includes(normalizedQuery),
    );
  };
  const visiblePrimaryChoices = primaryParentSearch.trim()
    ? filterParents(primaryParentSearch)
    : parentChoices.filter((choice) => choice.value === parentId);
  const visibleSecondaryChoices = secondaryParentSearch.trim()
    ? filterParents(secondaryParentSearch).filter((choice) => choice.value !== parentId)
    : parentChoices.filter((choice) => secondaryParentIds.includes(choice.value));

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setDateOfBirth("");
    setPrimaryParentRelationship("other");
    setSecondaryParentIds([]);
    setSecondaryParentRelationships({});
    setPrimaryParentSearch("");
    setSecondaryParentSearch("");
    setExistingParentIdentifier("");
    setExistingParentRelationship("other");
    setShowContactMenu(false);
    setShowExistingParentForm(false);
    setShowManagerParentSearch(false);
    setContactDrafts([]);
    setMissingParentSuggestion(null);
    setNotes("");
  };

  const updateContactDraft = <K extends keyof ContactDraft,>(
    contactId: string,
    field: K,
    value: ContactDraft[K],
  ) => {
    setContactDrafts((current) =>
      current.map((contact) =>
        contact.id === contactId ? { ...contact, [field]: value } : contact,
      ),
    );
  };

  const handleSecondaryParentsChange = (parentIds: string[]) => {
    const nextParentIds = parentIds.filter((id) => id !== parentId);
    setSecondaryParentIds(nextParentIds);
    setSecondaryParentRelationships((current) =>
      Object.fromEntries(
        nextParentIds.map((id) => [id, current[id] ?? "other"]),
      ),
    );
  };

  const handleAddSuggestedContact = () => {
    if (!missingParentSuggestion) {
      return;
    }

    const identifier = missingParentSuggestion.identifier;
    const normalizedIdentifier = normalizeContactIdentifier(identifier);
    setContactDrafts((current) => {
      const alreadyAdded = current.some(
        (contact) =>
          Boolean(contact.phone.trim()) &&
          normalizeContactIdentifier(contact.phone) === normalizedIdentifier,
      );

      return alreadyAdded
        ? current
        : [
            ...current,
            createContactDraft(identifier, existingParentRelationship),
          ];
    });
    setExistingParentIdentifier("");
    setShowExistingParentForm(false);
    setMissingParentSuggestion(null);
    setNotice(
      "The phone number was added to the contact-only list. Review it, then submit the student registration again.",
    );
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      setNotice("Enter the student's name and select a valid primary parent.");
      return;
    }

    setIsSubmitting(true);
    setMissingParentSuggestion(null);
    setNotice("");

    if (isParentRegistration && existingParentIdentifier.trim()) {
      const identifier = existingParentIdentifier.trim();
      let lookupIdentifier: string;
      try {
        lookupIdentifier = normalizeAlgerianPhone(identifier);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Invalid phone number.");
        setIsSubmitting(false);
        return;
      }
      const { data: parentExists, error: lookupError } = await supabase.rpc(
        "active_parent_exists_by_phone",
        { target_phone_number: lookupIdentifier },
      );

      if (lookupError) {
        setNotice(lookupError.message);
        setIsSubmitting(false);
        return;
      }

      if (!parentExists) {
        setMissingParentSuggestion({ identifier });
        setNotice(
          "No active parent account matched that phone number. The student was not submitted. You can add that person as a contact-only record below.",
        );
        setIsSubmitting(false);
        return;
      }
    }

    const { data: createdStudent, error } = await supabase
      .from("students")
      .insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        date_of_birth: dateOfBirth.trim() || null,
        gender,
        parent_id: parentId,
        class_id: isParentRegistration ? null : nullableUuid(classId),
        status: isParentRegistration ? "pending" : "active",
        notes: notes.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      setNotice(error.message);
      setIsSubmitting(false);
      return;
    }

    const linkedParentIds = secondaryParentIds.filter((id) => id !== parentId);
    const links = [
      {
        student_id: createdStudent.id,
        parent_id: parentId,
        relationship: primaryParentRelationship,
        is_primary: true,
      },
      ...linkedParentIds.map((secondaryParentId) => ({
        student_id: createdStudent.id,
        parent_id: secondaryParentId,
        relationship: secondaryParentRelationships[secondaryParentId] ?? "other",
        is_primary: false,
      })),
    ];
    const warnings: string[] = [];
    const { error: linkError } = await supabase.from("student_parents").insert(links);

    if (linkError) {
      warnings.push(linkError.message);
    }

    if (isParentRegistration && existingParentIdentifier.trim()) {
      const identifier = existingParentIdentifier.trim();
      const { data: wasLinked, error: identifierError } = await supabase.rpc(
        "link_secondary_parent_by_phone",
        {
          target_phone_number: normalizeAlgerianPhone(identifier),
          target_relationship: existingParentRelationship,
          target_student_id: createdStudent.id,
        },
      );

      if (identifierError) {
        warnings.push(identifierError.message);
      } else if (wasLinked === false) {
        warnings.push(
          "The secondary parent account became unavailable before it could be linked.",
        );
      }
    }

    const contactRows = contactDrafts
      .filter((contact) => contact.phone.trim())
      .map((contact) => ({
        student_id: createdStudent.id,
        full_name: contact.fullName.trim() || null,
        phone_number: contact.phone.trim() || null,
        relationship: contact.relationship,
        created_by: profile.id,
      }));

    if (contactRows.length > 0) {
      const { error: contactError } = await supabase
        .from("student_contacts")
        .insert(contactRows);

      if (contactError) {
        warnings.push(contactError.message);
      }
    }

    resetForm();
    onRefresh();
    const messages = [
      isParentRegistration
        ? "Student registration submitted for approval."
        : "Student registered successfully.",
    ];

    if (warnings.length > 0) {
      messages.push(`Some contacts could not be added: ${warnings.join(" ")}`);
    }
    setNotice(messages.join(" "));
    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      {isParentRegistration ? (
        <>
          <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
            {translate("You will be assigned automatically as the primary contact.")}
          </Text>
          <ChoiceRow
            choices={relationshipChoices}
            label="Your relationship to student"
            onChange={(value) =>
              setPrimaryParentRelationship(value as ParentRelationship)
            }
            value={primaryParentRelationship}
          />
        </>
      ) : null}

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
      <CalendarField
        label="Date of birth"
        maxDate={new Date().toISOString().slice(0, 10)}
        onChange={setDateOfBirth}
        value={dateOfBirth}
      />

      {isParentRegistration ? (
        showExistingParentForm ? (
          <View style={styles.contactDraft}>
            <View style={[styles.itemHeader, isRTL && styles.rtlRow]}>
              <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                {translate("Parent account")}
              </Text>
              <Pressable
                accessibilityLabel={translate("Remove contact")}
                onPress={() => {
                  setExistingParentIdentifier("");
                  setExistingParentRelationship("other");
                  setMissingParentSuggestion(null);
                  setShowExistingParentForm(false);
                }}
                style={styles.contactRemoveButton}
              >
                <Ionicons color="#b42318" name="trash-outline" size={19} />
              </Pressable>
            </View>
            <Field
              keyboardType="phone-pad"
              label="Existing parent phone number"
              onChangeText={(value) => {
                setExistingParentIdentifier(value);
                setMissingParentSuggestion(null);
              }}
              placeholder="Optional"
              value={existingParentIdentifier}
            />
            {existingParentIdentifier.trim() ? (
              <ChoiceRow
                choices={relationshipChoices}
                label="Additional parent's relationship"
                onChange={(value) =>
                  setExistingParentRelationship(value as ParentRelationship)
                }
                value={existingParentRelationship}
              />
            ) : null}
          </View>
        ) : null
      ) : (
        <>
          <Field
            label="Search primary parent"
            onChangeText={setPrimaryParentSearch}
            placeholder="Name or full phone number"
            value={primaryParentSearch}
          />
          <ChoiceRow
            choices={visiblePrimaryChoices}
            emptyText="Search to find a parent."
            label="Primary parent"
            onChange={setParentId}
            value={parentId}
          />
          <SmallButton
            label="Create new parent"
            onPress={onCreateParent}
          />
          <ChoiceRow
            choices={relationshipChoices}
            label="Relationship"
            onChange={(value) =>
              setPrimaryParentRelationship(value as ParentRelationship)
            }
            value={primaryParentRelationship}
          />
          <ChoiceRow
            choices={[{ label: "No class", value: "" }, ...classChoices]}
            emptyText="No classes available."
            label="Class"
            onChange={setClassId}
            value={classId}
          />
        </>
      )}

      {!isParentRegistration && showManagerParentSearch ? (
        <View style={styles.contactDraft}>
          <View style={[styles.itemHeader, isRTL && styles.rtlRow]}>
            <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
              {translate("Parent account contacts")}
            </Text>
            <Pressable
              accessibilityLabel={translate("Close parent search")}
              onPress={() => {
                setSecondaryParentSearch("");
                setShowManagerParentSearch(false);
              }}
              style={styles.contactRemoveButton}
            >
              <Ionicons color="#64748b" name="close" size={20} />
            </Pressable>
          </View>
          <Field
            label="Search additional parents"
            onChangeText={setSecondaryParentSearch}
            placeholder="Name or full phone number"
            value={secondaryParentSearch}
          />
          <MultiChoiceRow
            choices={visibleSecondaryChoices}
            emptyText="Search to find additional parents."
            label="Additional parent contacts"
            onChange={handleSecondaryParentsChange}
            values={secondaryParentIds.filter((id) => id !== parentId)}
          />
          {secondaryParentIds
            .filter((id) => id !== parentId)
            .map((secondaryParentId) => (
              <View key={secondaryParentId} style={styles.contactDraft}>
                <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                  {data.profiles.find((person) => person.id === secondaryParentId)
                    ?.full_name ?? translate("Parent")}
                </Text>
                <ChoiceRow
                  choices={relationshipChoices}
                  label="Relationship"
                  onChange={(value) =>
                    setSecondaryParentRelationships((current) => ({
                      ...current,
                      [secondaryParentId]: value as ParentRelationship,
                    }))
                  }
                  value={
                    secondaryParentRelationships[secondaryParentId] ?? "other"
                  }
                />
              </View>
            ))}
        </View>
      ) : null}

      {missingParentSuggestion ? (
        <View style={styles.contactSuggestion}>
          <InlineNotice message="No active parent account matched that phone number. The student was not submitted. You can add this person as a contact-only record." />
          <Text style={[styles.contactIdentifier, isRTL && styles.rtlText]}>
            {missingParentSuggestion.identifier}
          </Text>
          <View style={[styles.contactSuggestionActions, isRTL && styles.rtlRow]}>
            <SmallButton
              label="Add as contact only"
              onPress={handleAddSuggestedContact}
            />
            <Pressable
              accessibilityLabel={translate("Dismiss")}
              onPress={() => setMissingParentSuggestion(null)}
              style={styles.contactRemoveButton}
            >
              <Ionicons color="#64748b" name="close" size={20} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {contactDrafts.map((contact, index) => (
        <View key={contact.id} style={styles.contactDraft}>
          <View style={[styles.itemHeader, isRTL && styles.rtlRow]}>
            <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
              {`${translate("Contact-only person")} ${index + 1}`}
            </Text>
            <Pressable
              accessibilityLabel={translate("Remove contact")}
              onPress={() =>
                setContactDrafts((current) =>
                  current.filter((item) => item.id !== contact.id),
                )
              }
              style={styles.contactRemoveButton}
            >
              <Ionicons color="#b42318" name="trash-outline" size={19} />
            </Pressable>
          </View>
          <Field
            label="Contact full name"
            onChangeText={(value) => updateContactDraft(contact.id, "fullName", value)}
            value={contact.fullName}
          />
          <Field
            keyboardType="phone-pad"
            label="Contact phone"
            onChangeText={(value) => updateContactDraft(contact.id, "phone", value)}
            value={contact.phone}
          />
          <ChoiceRow
            choices={relationshipChoices}
            label="Relationship"
            onChange={(value) =>
              updateContactDraft(
                contact.id,
                "relationship",
                value as ParentRelationship,
              )
            }
            value={contact.relationship}
          />
        </View>
      ))}
      {showContactMenu ? (
        <View style={styles.contactDraft}>
          {isParentRegistration ? (
            !showExistingParentForm ? (
              <PrimaryButton
                label="Add parent account"
                onPress={() => {
                  setShowExistingParentForm(true);
                  setShowContactMenu(false);
                }}
              />
            ) : null
          ) : (
            <PrimaryButton
              label="Search parent account"
              onPress={() => {
                setShowManagerParentSearch(true);
                setShowContactMenu(false);
              }}
            />
          )}
          <PrimaryButton
            label="Add contact-only person"
            onPress={() => {
              setContactDrafts((current) => [
                ...current,
                createContactDraft(),
              ]);
              setShowContactMenu(false);
            }}
          />
          <PrimaryButton
            label="Cancel"
            onPress={() => setShowContactMenu(false)}
          />
        </View>
      ) : (
        <SmallButton
          label="Add contact"
          onPress={() => setShowContactMenu(true)}
        />
      )}

      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <PrimaryButton
        disabled={!canSubmit || isSubmitting}
        label={
          isSubmitting
            ? "Saving..."
            : isParentRegistration
              ? "Submit student registration"
              : "Save student"
        }
        onPress={handleSubmit}
      />
    </View>
  );
}
