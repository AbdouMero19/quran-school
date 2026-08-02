import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  governmentSchoolLevels,
  governmentSchoolLevelLabels,
  orphanStatuses,
  parentRelationshipLabels,
  parentRelationships,
  parentsMaritalStatusLabels,
  parentsMaritalStatuses,
} from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type {
  AppData,
  GovernmentSchoolLevel,
  OrphanStatus,
  ParentRelationship,
  ParentsMaritalStatus,
  Profile,
  StudentGender,
} from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { normalizeParentIdentifier } from "../utils/phone";
import { titleCase } from "../utils/school";
import {
  CalendarField,
  ChoiceRow,
  Field,
  InlineNotice,
  MultiChoiceRow,
  PrimaryButton,
  SmallButton,
} from "./ui";

type RegistrationStep = 1 | 2 | 3 | 4;
type ManagerPrimaryContactMode = "none" | "parent_account" | "contact_only";

type ContactDraft = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  relationship: ParentRelationship;
};

type MissingParentSuggestion = {
  draftId: string;
  identifier: string;
};

type ExistingParentDraft = {
  id: string;
  identifier: string;
  relationship: ParentRelationship;
};

type Props = {
  data: AppData;
  onCompleted: () => void;
  onCreateParent: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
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
  const isEmail = identifier.includes("@");

  return {
    id: `contact-${Date.now()}-${nextContactDraftId}`,
    fullName: "",
    email: isEmail ? identifier.trim().toLowerCase() : "",
    phone: isEmail ? "" : identifier.trim(),
    relationship,
  };
}

function createExistingParentDraft(): ExistingParentDraft {
  nextContactDraftId += 1;
  return {
    id: `parent-${Date.now()}-${nextContactDraftId}`,
    identifier: "",
    relationship: "other",
  };
}

function normalizeContactIdentifier(value: string) {
  const trimmed = value.trim().toLowerCase();
  return trimmed.includes("@") ? trimmed : trimmed.replace(/[^0-9+]/g, "");
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.registrationReviewRow}>
      <Text style={[styles.registrationReviewLabel, isRTL && styles.rtlText]}>
        {translate(label)}
      </Text>
      <Text style={[styles.registrationReviewValue, isRTL && styles.rtlText]}>
        {translate(value || "Not provided")}
      </Text>
    </View>
  );
}

export function StudentRegistrationForm({
  data,
  onCompleted,
  onCreateParent,
  onDirtyChange,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: Props) {
  const { isRTL, translate } = useLanguage();
  const isParentRegistration = profile.role === "parent";
  const [step, setStep] = useState<RegistrationStep>(1);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<StudentGender>("male");
  const [governmentSchoolLevel, setGovernmentSchoolLevel] =
    useState<GovernmentSchoolLevel>("primary");
  const [orphanStatus, setOrphanStatus] =
    useState<OrphanStatus>("not_orphaned");
  const [parentsMaritalStatus, setParentsMaritalStatus] =
    useState<ParentsMaritalStatus>("not_provided");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [classId, setClassId] = useState("");

  const [managerPrimaryMode, setManagerPrimaryMode] =
    useState<ManagerPrimaryContactMode>("none");
  const [parentId, setParentId] = useState(
    isParentRegistration ? profile.id : "",
  );
  const [primaryParentRelationship, setPrimaryParentRelationship] =
    useState<ParentRelationship>("other");
  const [primaryParentSearch, setPrimaryParentSearch] = useState("");
  const [primaryContactDraft, setPrimaryContactDraft] = useState<ContactDraft>(
    () => createContactDraft(),
  );
  const [secondaryParentIds, setSecondaryParentIds] = useState<string[]>([]);
  const [secondaryParentRelationships, setSecondaryParentRelationships] =
    useState<Record<string, ParentRelationship>>({});
  const [secondaryParentSearch, setSecondaryParentSearch] = useState("");
  const [existingParentDrafts, setExistingParentDrafts] = useState<
    ExistingParentDraft[]
  >([]);
  const [showContactMenu, setShowContactMenu] = useState(false);
  const [showManagerParentSearch, setShowManagerParentSearch] = useState(false);
  const [contactDrafts, setContactDrafts] = useState<ContactDraft[]>([]);
  const [missingParentSuggestion, setMissingParentSuggestion] =
    useState<MissingParentSuggestion | null>(null);

  const [noMedicalInformation, setNoMedicalInformation] = useState(true);
  const [allergies, setAllergies] = useState("");
  const [chronicConditions, setChronicConditions] = useState("");
  const [regularMedication, setRegularMedication] = useState("");
  const [supportNeeds, setSupportNeeds] = useState("");
  const [emergencyInstructions, setEmergencyInstructions] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parents = useMemo(
    () =>
      data.profiles.filter(
        (person) =>
          person.role === "parent" &&
          person.is_active !== false &&
          isUuid(person.id),
      ),
    [data.profiles],
  );
  const parentChoices = parents.map((parent) => ({
    label: parent.full_name,
    value: parent.id,
    detail: parent.phone_number ?? "Parent",
  }));
  const classChoices = data.classes
    .filter((classRow) => isUuid(classRow.id))
    .map((classRow) => ({
      label: classRow.name,
      value: classRow.id,
      detail: `${classRow.current_students ?? 0}/${classRow.capacity ?? 0} students`,
    }));
  const hasGeneralInformation =
    firstName.trim().length > 1 &&
    lastName.trim().length > 1 &&
    Boolean(dateOfBirth);
  const hasValidPrimaryContact =
    isParentRegistration ||
    managerPrimaryMode === "none" ||
    (managerPrimaryMode === "parent_account" && isUuid(parentId)) ||
    (managerPrimaryMode === "contact_only" &&
      primaryContactDraft.fullName.trim().length > 1 &&
      Boolean(primaryContactDraft.email.trim() || primaryContactDraft.phone.trim()));
  const isDirty = Boolean(
    firstName ||
      lastName ||
      dateOfBirth ||
      address ||
      notes ||
      classId ||
      gender !== "male" ||
      governmentSchoolLevel !== "primary" ||
      orphanStatus !== "not_orphaned" ||
      parentsMaritalStatus !== "not_provided" ||
      managerPrimaryMode !== "none" ||
      secondaryParentIds.length ||
      existingParentDrafts.length ||
      contactDrafts.length ||
      !noMedicalInformation ||
      step !== 1,
  );

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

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
    ? filterParents(secondaryParentSearch).filter(
        (choice) => choice.value !== parentId,
      )
    : parentChoices.filter((choice) =>
        secondaryParentIds.includes(choice.value),
      );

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
      const alreadyAdded = current.some((contact) =>
        [contact.email, contact.phone].some(
          (value) =>
            Boolean(value.trim()) &&
            normalizeContactIdentifier(value) === normalizedIdentifier,
        ),
      );
      return alreadyAdded
        ? current
        : [
            ...current,
            createContactDraft(
              identifier,
              existingParentDrafts.find(
                (draft) => draft.id === missingParentSuggestion.draftId,
              )?.relationship ?? "other",
            ),
          ];
    });
    setExistingParentDrafts((current) =>
      current.filter((draft) => draft.id !== missingParentSuggestion.draftId),
    );
    setMissingParentSuggestion(null);
    setNotice("The email or phone was added as a contact-only person.");
  };

  const goNext = () => {
    if (step === 1 && !hasGeneralInformation) {
      setNotice("Enter the student's first name, last name, and date of birth.");
      return;
    }
    if (step === 2 && !hasValidPrimaryContact) {
      setNotice("Complete the selected primary contact or choose no primary contact.");
      return;
    }
    setNotice("");
    setStep((current) => Math.min(4, current + 1) as RegistrationStep);
    requestAnimationFrame(onScrollToTop);
  };

  const rollbackStudent = async (studentId: string) => {
    await supabase.from("students").delete().eq("id", studentId);
  };

  const handleSubmit = async () => {
    if (!hasGeneralInformation || !hasValidPrimaryContact || isSubmitting) {
      setNotice("Review the required registration information.");
      return;
    }

    setIsSubmitting(true);
    setMissingParentSuggestion(null);
    setNotice("");

    if (isParentRegistration) {
      for (const draft of existingParentDrafts) {
        const identifier = draft.identifier.trim();
        if (!identifier) {
          setStep(2);
          requestAnimationFrame(onScrollToTop);
          setNotice("Enter an email or full phone number for every parent account.");
          setIsSubmitting(false);
          return;
        }
        let lookupIdentifier: string;
        try {
          lookupIdentifier = normalizeParentIdentifier(identifier);
        } catch (error) {
          setStep(2);
          requestAnimationFrame(onScrollToTop);
          setNotice(error instanceof Error ? error.message : "Invalid phone number.");
          setIsSubmitting(false);
          return;
        }
        const { data: parentExists, error: lookupError } = await supabase.rpc(
          "active_parent_exists_by_identifier",
          { target_identifier: lookupIdentifier },
        );
        if (lookupError) {
          setNotice(lookupError.message);
          setIsSubmitting(false);
          return;
        }
        if (!parentExists) {
          setMissingParentSuggestion({ draftId: draft.id, identifier });
          setStep(2);
          requestAnimationFrame(onScrollToTop);
          setNotice(
            "No active parent account matched that email or phone. The student was not submitted. You can add this person as a contact-only record.",
          );
          setIsSubmitting(false);
          return;
        }
      }
    }

    const primaryParentId = isParentRegistration
      ? profile.id
      : managerPrimaryMode === "parent_account"
        ? parentId
        : null;
    const { data: createdStudent, error: studentError } = await supabase
      .from("students")
      .insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        date_of_birth: dateOfBirth,
        gender,
        government_school_level: governmentSchoolLevel,
        orphan_status: orphanStatus,
        parents_marital_status: parentsMaritalStatus,
        address: address.trim() || null,
        parent_id: primaryParentId,
        class_id: isParentRegistration ? null : nullableUuid(classId),
        status: isParentRegistration ? "pending" : "active",
        notes: notes.trim() || null,
      })
      .select("id")
      .single();

    if (studentError || !createdStudent) {
      setNotice(studentError?.message ?? "Could not create the student.");
      setIsSubmitting(false);
      return;
    }

    const linkedParentIds = secondaryParentIds.filter(
      (id) => id !== primaryParentId,
    );
    const links = [
      ...(primaryParentId
        ? [
            {
              student_id: createdStudent.id,
              parent_id: primaryParentId,
              relationship: primaryParentRelationship,
              is_primary: true,
            },
          ]
        : []),
      ...linkedParentIds.map((secondaryParentId) => ({
        student_id: createdStudent.id,
        parent_id: secondaryParentId,
        relationship:
          secondaryParentRelationships[secondaryParentId] ?? "other",
        is_primary: false,
      })),
    ];

    if (links.length > 0) {
      const { error } = await supabase.from("student_parents").insert(links);
      if (error) {
        await rollbackStudent(createdStudent.id);
        setNotice(error.message);
        setIsSubmitting(false);
        return;
      }
    }

    if (isParentRegistration) {
      for (const draft of existingParentDrafts) {
        const { data: wasLinked, error } = await supabase.rpc(
          "link_secondary_parent_by_identifier",
          {
            target_identifier: normalizeParentIdentifier(draft.identifier),
            target_relationship: draft.relationship,
            target_student_id: createdStudent.id,
          },
        );
        if (error || wasLinked === false) {
          await rollbackStudent(createdStudent.id);
          setNotice(error?.message ?? "The additional parent could not be linked.");
          setIsSubmitting(false);
          return;
        }
      }
    }

    const contactRows = [
      ...(!isParentRegistration && managerPrimaryMode === "contact_only"
        ? [{ ...primaryContactDraft, isPrimary: true }]
        : []),
      ...contactDrafts.map((contact) => ({ ...contact, isPrimary: false })),
    ]
      .filter((contact) => contact.email.trim() || contact.phone.trim())
      .map((contact) => ({
        student_id: createdStudent.id,
        full_name: contact.fullName.trim() || null,
        email: contact.email.trim().toLowerCase() || null,
        phone_number: contact.phone.trim() || null,
        relationship: contact.relationship,
        is_primary: contact.isPrimary,
        created_by: profile.id,
      }));

    if (contactRows.length > 0) {
      const { error } = await supabase
        .from("student_contacts")
        .insert(contactRows);
      if (error) {
        await rollbackStudent(createdStudent.id);
        setNotice(error.message);
        setIsSubmitting(false);
        return;
      }
    }

    const { error: medicalError } = await supabase
      .from("student_medical_information")
      .insert({
        student_id: createdStudent.id,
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
        updated_by: profile.id,
      });

    if (medicalError) {
      await rollbackStudent(createdStudent.id);
      setNotice(medicalError.message);
      setIsSubmitting(false);
      return;
    }

    onDirtyChange(false);
    onRefresh();
    setNotice(
      isParentRegistration
        ? "Student registration submitted for approval."
        : "Student registered successfully.",
    );
    setIsSubmitting(false);
    onCompleted();
  };

  const renderContactDraft = (
    contact: ContactDraft,
    index: number,
    primary = false,
  ) => (
    <View key={contact.id} style={styles.contactDraft}>
      <View style={styles.itemHeader}>
        <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
          {translate(primary ? "Primary contact-only person" : "Contact-only person")}
          {!primary ? ` ${index + 1}` : ""}
        </Text>
        {!primary ? (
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
        ) : null}
      </View>
      <Field
        label="Contact full name"
        onChangeText={(value) =>
          primary
            ? setPrimaryContactDraft((current) => ({ ...current, fullName: value }))
            : updateContactDraft(contact.id, "fullName", value)
        }
        value={contact.fullName}
      />
      <Field
        autoCapitalize="none"
        keyboardType="email-address"
        label="Contact email"
        onChangeText={(value) =>
          primary
            ? setPrimaryContactDraft((current) => ({ ...current, email: value }))
            : updateContactDraft(contact.id, "email", value)
        }
        value={contact.email}
      />
      <Field
        keyboardType="phone-pad"
        label="Contact phone"
        onChangeText={(value) =>
          primary
            ? setPrimaryContactDraft((current) => ({ ...current, phone: value }))
            : updateContactDraft(contact.id, "phone", value)
        }
        value={contact.phone}
      />
      <ChoiceRow
        choices={relationshipChoices}
        label="Relationship"
        onChange={(value) =>
          primary
            ? setPrimaryContactDraft((current) => ({
                ...current,
                relationship: value as ParentRelationship,
              }))
            : updateContactDraft(
                contact.id,
                "relationship",
                value as ParentRelationship,
              )
        }
        value={contact.relationship}
      />
    </View>
  );

  return (
    <View style={styles.registrationForm}>
      <View style={styles.registrationStepper}>
        {([1, 2, 3, 4] as RegistrationStep[]).map((item) => {
          const labels = ["General", "Contacts", "Medical", "Review"];
          const active = step === item;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              key={item}
              onPress={() => {
                if (item === 1 || hasGeneralInformation) {
                  setStep(item);
                  requestAnimationFrame(onScrollToTop);
                }
              }}
              style={styles.registrationStep}
            >
              <View
                style={[
                  styles.registrationStepNumber,
                  active && styles.registrationStepNumberActive,
                ]}
              >
                <Text
                  style={[
                    styles.registrationStepNumberText,
                    active && styles.registrationStepNumberTextActive,
                  ]}
                >
                  {item}
                </Text>
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.registrationStepLabel,
                  active && styles.registrationStepLabelActive,
                ]}
              >
                {translate(labels[item - 1])}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {step === 1 ? (
        <View style={styles.registrationPhase}>
          <Text style={[styles.registrationPhaseTitle, isRTL && styles.rtlText]}>
            {translate("General information")}
          </Text>
          <Field label="First name" onChangeText={setFirstName} value={firstName} />
          <Field label="Last name" onChangeText={setLastName} value={lastName} />
          <CalendarField
            label="Date of birth"
            maxDate={new Date().toISOString().slice(0, 10)}
            onChange={setDateOfBirth}
            value={dateOfBirth}
          />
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
          {!isParentRegistration ? (
            <ChoiceRow
              choices={[{ label: "No class", value: "" }, ...classChoices]}
              emptyText="No classes available."
              label="Class"
              onChange={setClassId}
              value={classId}
            />
          ) : (
            <InlineNotice message="The class will be assigned during approval." />
          )}
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.registrationPhase}>
          <Text style={[styles.registrationPhaseTitle, isRTL && styles.rtlText]}>
            {translate("Contact information")}
          </Text>
          {isParentRegistration ? (
            <>
              <InlineNotice message="You will be assigned automatically as the primary contact." />
              <ChoiceRow
                choices={relationshipChoices}
                label="Your relationship to student"
                onChange={(value) =>
                  setPrimaryParentRelationship(value as ParentRelationship)
                }
                value={primaryParentRelationship}
              />
            </>
          ) : (
            <>
              <ChoiceRow
                choices={[
                  { label: "No primary contact", value: "none" },
                  { label: "Parent account", value: "parent_account" },
                  { label: "Contact only", value: "contact_only" },
                ]}
                label="Primary contact"
                onChange={(value) =>
                  setManagerPrimaryMode(value as ManagerPrimaryContactMode)
                }
                value={managerPrimaryMode}
              />
              {managerPrimaryMode === "parent_account" ? (
                <View style={styles.contactDraft}>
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
                  <SmallButton label="Create new parent" onPress={onCreateParent} />
                  <ChoiceRow
                    choices={relationshipChoices}
                    label="Relationship"
                    onChange={(value) =>
                      setPrimaryParentRelationship(value as ParentRelationship)
                    }
                    value={primaryParentRelationship}
                  />
                </View>
              ) : null}
              {managerPrimaryMode === "contact_only"
                ? renderContactDraft(primaryContactDraft, 0, true)
                : null}
            </>
          )}

          {isParentRegistration
            ? existingParentDrafts.map((draft, index) => (
                <View key={draft.id} style={styles.contactDraft}>
                  <View style={styles.itemHeader}>
                    <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                      {translate("Parent account")} {index + 1}
                    </Text>
                    <Pressable
                      accessibilityLabel={translate("Remove contact")}
                      onPress={() => {
                        setExistingParentDrafts((current) =>
                          current.filter((item) => item.id !== draft.id),
                        );
                        if (missingParentSuggestion?.draftId === draft.id) {
                          setMissingParentSuggestion(null);
                        }
                      }}
                      style={styles.contactRemoveButton}
                    >
                      <Ionicons color="#b42318" name="trash-outline" size={19} />
                    </Pressable>
                  </View>
                  <Field
                    autoCapitalize="none"
                    label="Existing parent email or full phone number"
                    onChangeText={(value) => {
                      setExistingParentDrafts((current) =>
                        current.map((item) =>
                          item.id === draft.id
                            ? { ...item, identifier: value }
                            : item,
                        ),
                      );
                      if (missingParentSuggestion?.draftId === draft.id) {
                        setMissingParentSuggestion(null);
                      }
                    }}
                    value={draft.identifier}
                  />
                  <ChoiceRow
                    choices={relationshipChoices}
                    label="Additional parent's relationship"
                    onChange={(value) =>
                      setExistingParentDrafts((current) =>
                        current.map((item) =>
                          item.id === draft.id
                            ? {
                                ...item,
                                relationship: value as ParentRelationship,
                              }
                            : item,
                        ),
                      )
                    }
                    value={draft.relationship}
                  />
                </View>
              ))
            : null}

          {!isParentRegistration && showManagerParentSearch ? (
            <View style={styles.contactDraft}>
              <View style={styles.itemHeader}>
                <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                  {translate("Parent account contacts")}
                </Text>
                <Pressable
                  accessibilityLabel={translate("Close parent search")}
                  onPress={() => setShowManagerParentSearch(false)}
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
                      {data.profiles.find(
                        (person) => person.id === secondaryParentId,
                      )?.full_name ?? translate("Parent")}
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
              <InlineNotice message="No active parent account matched that email or phone. Add this person as contact only." />
              <Text style={[styles.contactIdentifier, isRTL && styles.rtlText]}>
                {missingParentSuggestion.identifier}
              </Text>
              <SmallButton
                label="Add as contact only"
                onPress={handleAddSuggestedContact}
              />
            </View>
          ) : null}

          {contactDrafts.map((contact, index) =>
            renderContactDraft(contact, index),
          )}
          {showContactMenu ? (
            <View style={styles.contactDraft}>
              {isParentRegistration ? (
                <PrimaryButton
                  label="Add parent account"
                  onPress={() => {
                    setExistingParentDrafts((current) => [
                      ...current,
                      createExistingParentDraft(),
                    ]);
                    setShowContactMenu(false);
                  }}
                />
              ) : null}
              {!isParentRegistration ? (
                <PrimaryButton
                  label="Search parent account"
                  onPress={() => {
                    setShowManagerParentSearch(true);
                    setShowContactMenu(false);
                  }}
                />
              ) : null}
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
              <SmallButton label="Cancel" onPress={() => setShowContactMenu(false)} />
            </View>
          ) : (
            <SmallButton label="Add contact" onPress={() => setShowContactMenu(true)} />
          )}
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.registrationPhase}>
          <Text style={[styles.registrationPhaseTitle, isRTL && styles.rtlText]}>
            {translate("Medical information")}
          </Text>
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
          ) : (
            <InlineNotice message="No medical information will be recorded for this student." />
          )}
        </View>
      ) : null}

      {step === 4 ? (
        <View style={styles.registrationPhase}>
          <Text style={[styles.registrationPhaseTitle, isRTL && styles.rtlText]}>
            {translate("Review registration")}
          </Text>
          <View style={styles.registrationReviewSection}>
            <Text style={[styles.registrationReviewTitle, isRTL && styles.rtlText]}>
              {translate("General information")}
            </Text>
            <ReviewRow label="Full name" value={`${firstName} ${lastName}`.trim()} />
            <ReviewRow label="Date of birth" value={dateOfBirth} />
            <ReviewRow label="Gender" value={titleCase(gender)} />
            <ReviewRow
              label="Government school level"
              value={governmentSchoolLevelLabels[governmentSchoolLevel]}
            />
            <ReviewRow label="Orphan status" value={titleCase(orphanStatus)} />
            <ReviewRow
              label="Parents' situation"
              value={parentsMaritalStatusLabels[parentsMaritalStatus]}
            />
            <ReviewRow label="Address" value={address} />
            <ReviewRow label="Notes" value={notes} />
            <ReviewRow
              label="Class"
              value={
                isParentRegistration
                  ? "Pending assignment"
                  : data.classes.find((item) => item.id === classId)?.name ??
                    "No class"
              }
            />
          </View>
          <View style={styles.registrationReviewSection}>
            <Text style={[styles.registrationReviewTitle, isRTL && styles.rtlText]}>
              {translate("Contact information")}
            </Text>
            <ReviewRow
              label="Primary contact"
              value={
                isParentRegistration
                  ? [profile.full_name, profile.phone_number]
                      .filter(Boolean)
                      .join(" - ")
                  : managerPrimaryMode === "parent_account"
                    ? (() => {
                        const parent = data.profiles.find(
                          (item) => item.id === parentId,
                        );
                        return parent
                          ? [parent.full_name, parent.phone_number]
                              .filter(Boolean)
                              .join(" - ")
                          : "Not provided";
                      })()
                    : managerPrimaryMode === "contact_only"
                      ? primaryContactDraft.fullName
                      : "No primary contact"
              }
            />
            {(isParentRegistration || managerPrimaryMode !== "none") ? (
              <ReviewRow
                label="Relationship"
                value={
                  parentRelationshipLabels[
                    !isParentRegistration && managerPrimaryMode === "contact_only"
                      ? primaryContactDraft.relationship
                      : primaryParentRelationship
                  ]
                }
              />
            ) : null}
            {!isParentRegistration && managerPrimaryMode === "contact_only" ? (
              <ReviewRow
                label="Phone or email"
                value={[primaryContactDraft.phone, primaryContactDraft.email]
                  .filter(Boolean)
                  .join(" - ")}
              />
            ) : null}
            {secondaryParentIds.map((secondaryParentId, index) => (
              <ReviewRow
                key={secondaryParentId}
                label={`${translate("Additional parent")} ${index + 1}`}
                value={`${
                  [
                    data.profiles.find((item) => item.id === secondaryParentId)
                      ?.full_name ?? translate("Parent"),
                    data.profiles.find((item) => item.id === secondaryParentId)
                      ?.phone_number,
                  ]
                    .filter(Boolean)
                    .join(" - ")
                } - ${translate(
                  parentRelationshipLabels[
                    secondaryParentRelationships[secondaryParentId] ?? "other"
                  ],
                )}`}
              />
            ))}
            {existingParentDrafts.map((draft, index) => (
              <ReviewRow
                key={draft.id}
                label={`${translate("Additional parent")} ${
                  secondaryParentIds.length + index + 1
                }`}
                value={`${draft.identifier} - ${translate(
                  parentRelationshipLabels[draft.relationship],
                )}`}
              />
            ))}
            {contactDrafts.map((contact, index) => (
              <ReviewRow
                key={contact.id}
                label={`${translate("Contact only")} ${index + 1}`}
                value={[
                  contact.fullName,
                  contact.phone,
                  contact.email,
                  translate(parentRelationshipLabels[contact.relationship]),
                ]
                  .filter(Boolean)
                  .join(" - ")}
              />
            ))}
            {secondaryParentIds.length === 0 &&
            existingParentDrafts.length === 0 &&
            contactDrafts.length === 0 ? (
              <ReviewRow label="Additional contacts" value="None" />
            ) : null}
          </View>
          <View style={styles.registrationReviewSection}>
            <Text style={[styles.registrationReviewTitle, isRTL && styles.rtlText]}>
              {translate("Medical information")}
            </Text>
            {noMedicalInformation ? (
              <ReviewRow label="Medical information" value="No medical information to report" />
            ) : (
              <>
                <ReviewRow label="Allergies" value={allergies} />
                <ReviewRow label="Chronic medical conditions" value={chronicConditions} />
                <ReviewRow label="Regular medication" value={regularMedication} />
                <ReviewRow
                  label="Special educational or accessibility needs"
                  value={supportNeeds}
                />
                <ReviewRow label="Emergency instructions" value={emergencyInstructions} />
              </>
            )}
          </View>
          <PrimaryButton
            disabled={isSubmitting}
            label={
              isSubmitting
                ? "Saving..."
                : isParentRegistration
                  ? "Submit student registration"
                  : "Save student"
            }
            onPress={() => void handleSubmit()}
          />
        </View>
      ) : null}

      <View style={styles.registrationNavigation}>
        <Pressable
          accessibilityRole="button"
          disabled={step === 1 || isSubmitting}
          onPress={() => {
            setStep((current) =>
              Math.max(1, current - 1) as RegistrationStep,
            );
            requestAnimationFrame(onScrollToTop);
          }}
          style={[
            styles.registrationBackButton,
            step === 1 && styles.buttonDisabled,
          ]}
        >
          <Ionicons color="#126f62" name="chevron-back" size={19} />
          <Text style={styles.registrationBackText}>{translate("Back")}</Text>
        </Pressable>
        {step < 4 ? (
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={goNext}
            style={styles.registrationNextButton}
          >
            <Text style={styles.registrationNextText}>{translate("Next")}</Text>
            <Ionicons color="#ffffff" name="chevron-forward" size={19} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
