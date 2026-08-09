import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import {
  ChoiceRow,
  DeleteButton,
  EditButton,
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
import { parentRelationshipLabels, roleLabels } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import {
  createUserFromMobile,
  deleteUserFromMobile,
  updateUserFromMobile,
} from "../lib/usersApi";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, ParentRelationship, Profile, UserRole } from "../types";
import { isUuid } from "../utils/ids";
import { normalizeAlgerianPhone, toLocalAlgerianPhone } from "../utils/phone";
import {
  canCreateRole,
  className,
  hasProfileRole,
  matchesSearch,
  studentName,
} from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialCreateRole?: UserRole;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

type MatchingStudentContact = {
  classLabel: string;
  contactName: string;
  isPrimary: boolean;
  relationship: ParentRelationship;
  studentId: string;
  studentLabel: string;
};

function comparablePhone(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  try {
    return normalizeAlgerianPhone(value);
  } catch {
    return value.replace(/[^0-9+]/g, "");
  }
}

function matchingStudentContacts(data: AppData, parent: Profile) {
  const parentPhone = comparablePhone(parent.phone_number);
  const matches = new Map<string, MatchingStudentContact>();

  if (!parentPhone) {
    return [];
  }

  data.studentContacts.forEach((contact) => {
    if (comparablePhone(contact.phone_number) !== parentPhone) {
      return;
    }

    const student = data.students.find((item) => item.id === contact.student_id);
    if (!student) {
      return;
    }

    const existing = matches.get(student.id);
    if (existing && (existing.isPrimary || !contact.is_primary)) {
      return;
    }

    matches.set(student.id, {
      classLabel: className(data, student.class_id),
      contactName: contact.full_name ?? parent.full_name,
      isPrimary: contact.is_primary === true,
      relationship: contact.relationship,
      studentId: student.id,
      studentLabel: studentName(student),
    });
  });

  return [...matches.values()].sort((left, right) =>
    left.studentLabel.localeCompare(right.studentLabel),
  );
}

export function UsersScreen({
  data,
  initialCreateRole,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(Boolean(initialCreateRole));
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [approvingParentId, setApprovingParentId] = useState<string | null>(null);
  const [reviewingParentId, setReviewingParentId] = useState<string | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("__all");
  const [statusFilter, setStatusFilter] = useState("__all");
  const filteredProfiles = useMemo(
    () =>
      data.profiles.filter(
        (person) =>
          (roleFilter === "__all" ||
            hasProfileRole(person, roleFilter as UserRole)) &&
          (statusFilter === "__all" ||
            (statusFilter === "active"
              ? person.is_active !== false
              : person.is_active === false)) &&
          matchesSearch(
            query,
            person.full_name,
            person.phone_number,
            ...(person.roles ?? [person.role]),
            ...(person.roles ?? [person.role]).map((role) => roleLabels[role]),
          ),
      ),
    [data.profiles, query, roleFilter, statusFilter],
  );
  const pagination = usePagination(
    filteredProfiles,
    `${query}\u0000${roleFilter}\u0000${statusFilter}`,
  );
  const staff = pagination.pageItems.filter((person) =>
    (["director", "admin", "teacher"] as UserRole[]).some((role) =>
      hasProfileRole(person, role),
    ),
  );
  const parents = pagination.pageItems.filter(
    (person) => hasProfileRole(person, "parent") && !staff.includes(person),
  );
  const students = pagination.pageItems.filter(
    (person) =>
      hasProfileRole(person, "student") &&
      !staff.includes(person) &&
      !parents.includes(person),
  );
  const activeFilterCount =
    Number(roleFilter !== "__all") + Number(statusFilter !== "__all");

  const handleApproveParent = async (parentId: string, studentIds: string[]) => {
    setApprovingParentId(parentId);
    setNotice("");

    const { error } = await supabase.rpc("approve_parent_profile", {
      target_parent_id: parentId,
      target_student_ids: studentIds,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Parent account approved.");
      setReviewingParentId(null);
      setSelectedStudentIds([]);
      onRefresh();
    }

    setApprovingParentId(null);
  };

  const handleDeleteUser = async (userId: string) => {
    setNotice("");

    try {
      await deleteUserFromMobile(userId);
      setNotice("User deleted.");
      onRefresh();
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete user.");
      return false;
    }
  };

  return (
    <View style={styles.stack}>
      <Section
        title="Users"
        action={
          <SmallButton
            label={showForm ? "Close" : "Add user"}
            onPress={() => {
              setEditingUserId(null);
              setShowForm((value) => !value);
            }}
          />
        }
      >
        {showForm ? (
          <UserForm
            actor={profile}
            data={data}
            initialRole={initialCreateRole}
            onRefresh={onRefresh}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={
            showForm || editingUserId !== null || reviewingParentId !== null
          }
          onClear={() => {
            setQuery("");
            setRoleFilter("__all");
            setStatusFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search users"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              ...(["director", "admin", "teacher", "parent", "student"] as UserRole[]).map(
                (role) => ({ label: roleLabels[role], value: role }),
              ),
            ]}
            label="Role"
            onChange={setRoleFilter}
            value={roleFilter}
          />
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
            ]}
            label="Status"
            onChange={setStatusFilter}
            value={statusFilter}
          />
        </SearchFilterPanel>

        {data.profiles.length === 0 ? (
          <EmptyState text="No users found." />
        ) : filteredProfiles.length === 0 ? (
          <EmptyState text="No users match your search." />
        ) : (
          <>
            {staff.length > 0 ? (
              <UserGroup
                approvingParentId={approvingParentId}
                currentUserId={profile.id}
                data={data}
                editingUserId={editingUserId}
                onApproveParent={handleApproveParent}
                onApprovalReviewChange={(parentId) => {
                  setReviewingParentId(parentId);
                  setSelectedStudentIds([]);
                }}
                onDeleteUser={handleDeleteUser}
                onEditingUserChange={(userId) => {
                  setEditingUserId(userId);
                  if (userId) {
                    setShowForm(false);
                  }
                }}
                onRefresh={onRefresh}
                onStudentAssociationToggle={(studentId) =>
                  setSelectedStudentIds((current) =>
                    current.includes(studentId)
                      ? current.filter((id) => id !== studentId)
                      : [...current, studentId],
                  )
                }
                reviewingParentId={reviewingParentId}
                selectedStudentIds={selectedStudentIds}
                setNotice={setNotice}
                title="Staff"
                users={staff}
              />
            ) : null}
            {parents.length > 0 ? (
              <UserGroup
                data={data}
                approvingParentId={approvingParentId}
                currentUserId={profile.id}
                editingUserId={editingUserId}
                onApproveParent={handleApproveParent}
                onApprovalReviewChange={(parentId) => {
                  setReviewingParentId(parentId);
                  setSelectedStudentIds([]);
                }}
                onDeleteUser={handleDeleteUser}
                onEditingUserChange={(userId) => {
                  setEditingUserId(userId);
                  if (userId) {
                    setShowForm(false);
                  }
                }}
                onRefresh={onRefresh}
                onStudentAssociationToggle={(studentId) =>
                  setSelectedStudentIds((current) =>
                    current.includes(studentId)
                      ? current.filter((id) => id !== studentId)
                      : [...current, studentId],
                  )
                }
                reviewingParentId={reviewingParentId}
                selectedStudentIds={selectedStudentIds}
                setNotice={setNotice}
                title="Parents"
                users={parents}
              />
            ) : null}
            {students.length > 0 ? (
              <UserGroup
                data={data}
                approvingParentId={approvingParentId}
                currentUserId={profile.id}
                editingUserId={editingUserId}
                onDeleteUser={handleDeleteUser}
                onEditingUserChange={(userId) => {
                  setEditingUserId(userId);
                  if (userId) {
                    setShowForm(false);
                  }
                }}
                onRefresh={onRefresh}
                setNotice={setNotice}
                title="Students"
                users={students}
              />
            ) : null}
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

function UserGroup({
  approvingParentId,
  currentUserId,
  data,
  editingUserId,
  onApproveParent,
  onApprovalReviewChange,
  onDeleteUser,
  onEditingUserChange,
  onRefresh,
  onStudentAssociationToggle,
  reviewingParentId,
  selectedStudentIds,
  setNotice,
  title,
  users,
}: {
  approvingParentId?: string | null;
  currentUserId: string;
  data: AppData;
  editingUserId: string | null;
  onApproveParent?: (parentId: string, studentIds: string[]) => void;
  onApprovalReviewChange?: (parentId: string | null) => void;
  onDeleteUser: (userId: string) => Promise<boolean>;
  onEditingUserChange: (userId: string | null) => void;
  onRefresh: () => void;
  onStudentAssociationToggle?: (studentId: string) => void;
  reviewingParentId?: string | null;
  selectedStudentIds?: string[];
  setNotice: (message: string) => void;
  title: string;
  users: Profile[];
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.detailSection}>
      <Text style={[styles.detailSectionTitle, isRTL && styles.rtlText]}>
        {translate(title)}
      </Text>
      <View style={styles.stackSmall}>
        {users.map((user) => {
          const contactMatches = matchingStudentContacts(data, user);
          const linkedStudent = data.students.find(
            (student) => student.profile_id === user.id,
          );
          const isReviewingApproval = reviewingParentId === user.id;
          const parentMembership = user.role_memberships?.find(
            (membership) => membership.role === "parent",
          );
          const isPendingParent = parentMembership
            ? parentMembership.is_active === false
            : user.role === "parent" && user.is_active === false;

          return (
          <View key={user.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{user.full_name}</Text>
              <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                {(user.roles ?? [user.role])
                  .map((role) => translate(roleLabels[role]))
                  .join(" / ")}
              </Text>
            </View>
            <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
              {translate("Phone")}: {user.phone_number ?? translate("No phone")}
            </Text>
            <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
              {translate("Account")}: {translate(user.is_active === false ? "Inactive" : "Active")}
            </Text>
            {linkedStudent ? (
              <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                {translate("Student profile")}: {studentName(linkedStudent)}
              </Text>
            ) : null}
            {isPendingParent &&
            onApproveParent &&
            onApprovalReviewChange &&
            !isReviewingApproval ? (
              <PrimaryButton
                disabled={approvingParentId !== null}
                label="Review parent approval"
                onPress={() => onApprovalReviewChange(user.id)}
              />
            ) : null}
            {isReviewingApproval &&
            onApproveParent &&
            onApprovalReviewChange &&
            onStudentAssociationToggle ? (
              <View style={styles.contactDraft}>
                <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>
                  {translate("Matching student contacts")}
                </Text>
                <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                  {translate("Choose which contact-only records should become this parent account.")}
                </Text>
                {contactMatches.length === 0 ? (
                  <Text style={[styles.emptyText, isRTL && styles.rtlText]}>
                    {translate("No students have this contact-only phone number.")}
                  </Text>
                ) : (
                  contactMatches.map((match) => {
                    const isSelected = selectedStudentIds?.includes(match.studentId) === true;
                    return (
                      <View key={match.studentId} style={styles.detailListItem}>
                        <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>
                          {match.studentLabel}
                        </Text>
                        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                          {translate("Class")}: {match.classLabel}
                        </Text>
                        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                          {translate("Contact")}: {match.contactName}
                        </Text>
                        <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
                          {translate("Relationship")}: {translate(parentRelationshipLabels[match.relationship])}
                        </Text>
                        <SmallButton
                          label={isSelected ? "Do not associate" : "Associate"}
                          onPress={() => onStudentAssociationToggle(match.studentId)}
                        />
                      </View>
                    );
                  })
                )}
                <View style={styles.recordActions}>
                  <PrimaryButton
                    disabled={approvingParentId !== null}
                    label={approvingParentId === user.id ? "Approving..." : "Approve and save"}
                    onPress={() => onApproveParent(user.id, selectedStudentIds ?? [])}
                  />
                  <SmallButton
                    label="Cancel"
                    onPress={() => onApprovalReviewChange(null)}
                  />
                </View>
              </View>
            ) : null}
            {editingUserId === user.id ? (
              <ManagedUserEditForm
                data={data}
                onCancel={() => onEditingUserChange(null)}
                onRefresh={onRefresh}
                setNotice={setNotice}
                user={user}
              />
            ) : null}
            {user.id !== currentUserId ? (
              <View style={styles.recordActions}>
                <EditButton
                  label="Modify user"
                  onPress={() =>
                    onEditingUserChange(
                      editingUserId === user.id ? null : user.id,
                    )
                  }
                />
                <DeleteButton
                  confirmMessage="This authentication account and profile will be permanently deleted. Deletion may be blocked while school records still reference this user."
                  label="Delete user"
                  onConfirm={() => onDeleteUser(user.id)}
                />
              </View>
            ) : null}
          </View>
          );
        })}
      </View>
    </View>
  );
}

function ManagedUserEditForm({
  data,
  onCancel,
  onRefresh,
  setNotice,
  user,
}: {
  data: AppData;
  onCancel: () => void;
  onRefresh: () => void;
  setNotice: (message: string) => void;
  user: Profile;
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phoneNumber, setPhoneNumber] = useState(toLocalAlgerianPhone(user.phone_number));
  const [roles, setRoles] = useState<UserRole[]>(user.roles ?? [user.role]);
  const [studentId, setStudentId] = useState(
    data.students.find((student) => student.profile_id === user.id)?.id ?? "",
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (roles.length === 0) {
      setNotice("Select at least one role.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }

    if (roles.includes("student") && !isUuid(studentId)) {
      setNotice("Select the student profile for this account.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    try {
      await updateUserFromMobile({
        fullName: fullName.trim(),
        isActive: user.is_active !== false,
        ...(newPassword ? { password: newPassword } : {}),
        phoneNumber: normalizeAlgerianPhone(phoneNumber),
        roles,
        studentId: roles.includes("student") ? studentId : null,
        userId: user.id,
      });
      setNotice("User updated.");
      onCancel();
      onRefresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update user.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.contactDraft}>
      <Field label="Full name" onChangeText={setFullName} value={fullName} />
      <Field
        keyboardType="phone-pad"
        label="Phone"
        onChangeText={setPhoneNumber}
        value={phoneNumber}
      />
      <MultiChoiceRow
        choices={(["parent", "student", "teacher", "admin", "director"] as UserRole[]).map(
          (role) => ({ label: roleLabels[role], value: role }),
        )}
        label="Roles"
        onChange={(values) => setRoles(values as UserRole[])}
        values={roles}
      />
      {roles.includes("student") ? (
        <StudentAccountPicker
          currentUserId={user.id}
          data={data}
          onChange={setStudentId}
          value={studentId}
        />
      ) : null}
      <Field
        label="New password (optional)"
        onChangeText={setNewPassword}
        secureTextEntry
        value={newPassword}
      />
      <Field
        label="Confirm new password"
        onChangeText={setConfirmPassword}
        secureTextEntry
        value={confirmPassword}
      />
      <View style={styles.recordActions}>
        <PrimaryButton
          disabled={isSaving || fullName.trim().length < 2}
          label={isSaving ? "Saving..." : "Save changes"}
          onPress={handleSave}
        />
        <SmallButton label="Cancel" onPress={onCancel} />
      </View>
    </View>
  );
}

function StudentAccountPicker({
  currentUserId,
  data,
  onChange,
  value,
}: {
  currentUserId?: string;
  data: AppData;
  onChange: (studentId: string) => void;
  value: string;
}) {
  const [search, setSearch] = useState("");
  const choices = data.students
    .filter(
      (student) =>
        !student.profile_id ||
        student.profile_id === currentUserId ||
        student.id === value,
    )
    .filter(
      (student) =>
        student.id === value ||
        (search.trim().length > 0 &&
          matchesSearch(
            search,
            studentName(student),
            className(data, student.class_id),
          )),
    )
    .map((student) => ({
      detail: className(data, student.class_id),
      label: studentName(student),
      value: student.id,
    }));

  return (
    <View style={styles.contactDraft}>
      <Field
        label="Search student profiles"
        onChangeText={setSearch}
        placeholder="Student name"
        value={search}
      />
      <ChoiceRow
        choices={choices}
        emptyText="Search to select a student profile."
        label="Student profile"
        onChange={onChange}
        value={value}
      />
    </View>
  );
}

function UserForm({
  actor,
  data,
  initialRole,
  onRefresh,
  setNotice,
}: {
  actor: Profile;
  data: AppData;
  initialRole?: UserRole;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const roleOptions = useMemo<UserRole[]>(
    () => ["parent", "student", "teacher", "admin", "director"],
    [],
  );
  const [roles, setRoles] = useState<UserRole[]>([
    initialRole && roleOptions.includes(initialRole)
      ? initialRole
      : roleOptions[0],
  ]);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [studentId, setStudentId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit =
    fullName.trim().length > 1 &&
    phoneNumber.trim().length > 0 &&
    password.length > 0 &&
    roles.length > 0 &&
    (!roles.includes("student") || isUuid(studentId)) &&
    roles.every((role) => canCreateRole(actor.role, role));

  const handleSubmit = async () => {
    setErrorMessage("");
    setNotice("");

    if (!canSubmit) {
      setErrorMessage(
        "Enter a name, phone number, at least one allowed role, and password.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await createUserFromMobile({
        fullName: fullName.trim(),
        password,
        phoneNumber: normalizeAlgerianPhone(phoneNumber),
        roles,
        ...(roles.includes("student") ? { studentId } : {}),
      });
      setFullName("");
      setPhoneNumber("");
      setPassword("");
      setStudentId("");
      setNotice(result.message ?? "User created successfully.");
      onRefresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not create user.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.formBox}>
      {errorMessage ? <InlineNotice tone="danger" message={errorMessage} /> : null}

      <MultiChoiceRow
        choices={roleOptions.map((option) => ({
          label: roleLabels[option],
          value: option,
        }))}
        label="Roles"
        onChange={(values) => setRoles(values as UserRole[])}
        values={roles}
      />

      {roles.includes("student") ? (
        <StudentAccountPicker
          data={data}
          onChange={(nextStudentId) => {
            setStudentId(nextStudentId);
            if (!fullName.trim()) {
              const student = data.students.find(
                (item) => item.id === nextStudentId,
              );
              if (student) {
                setFullName(studentName(student));
              }
            }
          }}
          value={studentId}
        />
      ) : null}

      <Field label="Full name" onChangeText={setFullName} value={fullName} />
      <Field
        keyboardType="phone-pad"
        label="Phone"
        onChangeText={setPhoneNumber}
        placeholder="0555555555"
        value={phoneNumber}
      />
      <Field
        label="Temporary password"
        onChangeText={setPassword}
        secureTextEntry
        value={password}
      />

      <PrimaryButton
        disabled={isSubmitting}
        label={isSubmitting ? "Creating..." : "Create user"}
        onPress={handleSubmit}
      />
    </View>
  );
}
