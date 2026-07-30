import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import {
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  InlineNotice,
  PaginationControls,
  PrimaryButton,
  SearchFilterPanel,
  Section,
  SmallButton,
} from "../components/ui";
import { roleLabels } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { useLanguage } from "../i18n/LanguageContext";
import {
  createUserFromMobile,
  deleteUserFromMobile,
} from "../lib/usersApi";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Profile, UserRole } from "../types";
import { canCreateRole, matchesSearch, titleCase } from "../utils/school";

type ScreenProps = {
  data: AppData;
  initialCreateRole?: UserRole;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function UsersScreen({
  data,
  initialCreateRole,
  onRefresh,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(Boolean(initialCreateRole));
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [approvingParentId, setApprovingParentId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("__all");
  const [statusFilter, setStatusFilter] = useState("__all");
  const filteredProfiles = useMemo(
    () =>
      data.profiles.filter(
        (person) =>
          (roleFilter === "__all" || person.role === roleFilter) &&
          (statusFilter === "__all" ||
            (statusFilter === "active"
              ? person.is_active !== false
              : person.is_active === false)) &&
          matchesSearch(
            query,
            person.full_name,
            person.phone_number,
            person.role,
            roleLabels[person.role],
          ),
      ),
    [data.profiles, query, roleFilter, statusFilter],
  );
  const pagination = usePagination(
    filteredProfiles,
    `${query}\u0000${roleFilter}\u0000${statusFilter}`,
  );
  const staff = pagination.pageItems.filter((person) => person.role !== "parent");
  const parents = pagination.pageItems.filter((person) => person.role === "parent");
  const activeFilterCount =
    Number(roleFilter !== "__all") + Number(statusFilter !== "__all");

  const handleApproveParent = async (parentId: string) => {
    setApprovingParentId(parentId);
    setNotice("");

    const { error } = await supabase.rpc("approve_parent_profile", {
      target_parent_id: parentId,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Parent account approved.");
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
            initialRole={initialCreateRole}
            onRefresh={onRefresh}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm || editingUserId !== null}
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
              ...(["director", "admin", "teacher", "parent"] as UserRole[]).map(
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
                title="Staff"
                users={staff}
              />
            ) : null}
            {parents.length > 0 ? (
              <UserGroup
                approvingParentId={approvingParentId}
                currentUserId={profile.id}
                editingUserId={editingUserId}
                onApproveParent={handleApproveParent}
                onDeleteUser={handleDeleteUser}
                onEditingUserChange={(userId) => {
                  setEditingUserId(userId);
                  if (userId) {
                    setShowForm(false);
                  }
                }}
                onRefresh={onRefresh}
                setNotice={setNotice}
                title="Parents"
                users={parents}
              />
            ) : null}
            <PaginationControls
              currentPage={pagination.currentPage}
              onPageChange={pagination.setPage}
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
  editingUserId,
  onApproveParent,
  onDeleteUser,
  onEditingUserChange,
  onRefresh,
  setNotice,
  title,
  users,
}: {
  approvingParentId?: string | null;
  currentUserId: string;
  editingUserId: string | null;
  onApproveParent?: (parentId: string) => void;
  onDeleteUser: (userId: string) => Promise<boolean>;
  onEditingUserChange: (userId: string | null) => void;
  onRefresh: () => void;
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
        {users.map((user) => (
          <View key={user.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={[styles.itemTitle, isRTL && styles.rtlText]}>{user.full_name}</Text>
              <Text style={[styles.badgeText, isRTL && styles.rtlText]}>
                {translate(roleLabels[user.role])}
              </Text>
            </View>
            <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
              {translate("Phone")}: {user.phone_number ?? translate("No phone")}
            </Text>
            <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
              {translate("Account")}: {translate(user.is_active === false ? "Inactive" : "Active")}
            </Text>
            {user.role === "parent" && user.is_active === false && onApproveParent ? (
              <PrimaryButton
                disabled={approvingParentId !== null}
                label={
                  approvingParentId === user.id ? "Approving..." : "Approve parent account"
                }
                onPress={() => onApproveParent(user.id)}
              />
            ) : null}
            {editingUserId === user.id ? (
              <ManagedUserEditForm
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
        ))}
      </View>
    </View>
  );
}

function ManagedUserEditForm({
  onCancel,
  onRefresh,
  setNotice,
  user,
}: {
  onCancel: () => void;
  onRefresh: () => void;
  setNotice: (message: string) => void;
  user: Profile;
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phoneNumber, setPhoneNumber] = useState(user.phone_number ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice("");
    const { error } = await supabase.rpc("update_managed_profile", {
      target_full_name: fullName.trim(),
      target_is_active: user.is_active !== false,
      target_phone_number: phoneNumber.trim() || null,
      target_user_id: user.id,
    });

    if (error) {
      setNotice(error.message);
      setIsSaving(false);
      return;
    }

    setNotice("User updated.");
    onCancel();
    onRefresh();
    setIsSaving(false);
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

function UserForm({
  actor,
  initialRole,
  onRefresh,
  setNotice,
}: {
  actor: Profile;
  initialRole?: UserRole;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const roleOptions = useMemo<UserRole[]>(
    () => ["parent", "teacher", "admin", "director"],
    [],
  );
  const [role, setRole] = useState<UserRole>(
    initialRole && roleOptions.includes(initialRole)
      ? initialRole
      : roleOptions[0],
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit =
    fullName.trim().length > 1 &&
    email.trim().includes("@") &&
    password.length >= 6 &&
    canCreateRole(actor.role, role);

  const handleSubmit = async () => {
    setErrorMessage("");
    setNotice("");

    if (!canSubmit) {
      setErrorMessage(
        "Enter a name, email, allowed role, and 6 character password.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      await createUserFromMobile({
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        password,
        phoneNumber: phoneNumber.trim(),
        role,
      });
      setFullName("");
      setEmail("");
      setPhoneNumber("");
      setPassword("");
      setNotice("User created successfully.");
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

      <ChoiceRow
        choices={roleOptions.map((option) => ({
          label: roleLabels[option],
          value: option,
        }))}
        label="Role"
        onChange={(value) => setRole(value as UserRole)}
        value={role}
      />

      <Field label="Full name" onChangeText={setFullName} value={fullName} />
      <Field
        autoCapitalize="none"
        keyboardType="email-address"
        label="Email"
        onChangeText={setEmail}
        value={email}
      />
      <Field
        keyboardType="phone-pad"
        label="Phone"
        onChangeText={setPhoneNumber}
        placeholder="055..."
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
