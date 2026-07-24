import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import {
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  InlineNotice,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { roleLabels } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import {
  createUserFromMobile,
  deleteUserFromMobile,
  webApiUrl,
} from "../lib/usersApi";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Profile, UserRole } from "../types";
import { canCreateRole } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function UsersScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [approvingParentId, setApprovingParentId] = useState<string | null>(null);
  const staff = data.profiles.filter((person) => person.role !== "parent");
  const parents = data.profiles.filter((person) => person.role === "parent");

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
            onPress={() => setShowForm((value) => !value)}
          />
        }
      >
        {showForm ? (
          <UserForm actor={profile} onRefresh={onRefresh} setNotice={setNotice} />
        ) : null}

        {staff.length === 0 && parents.length === 0 ? (
          <EmptyState text="No users found." />
        ) : (
          <>
            {staff.length > 0 ? (
              <UserGroup
                currentUserId={profile.id}
                onDeleteUser={handleDeleteUser}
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
                onApproveParent={handleApproveParent}
                onDeleteUser={handleDeleteUser}
                onRefresh={onRefresh}
                setNotice={setNotice}
                title="Parents"
                users={parents}
              />
            ) : null}
          </>
        )}
      </Section>
    </View>
  );
}

function UserGroup({
  approvingParentId,
  currentUserId,
  onApproveParent,
  onDeleteUser,
  onRefresh,
  setNotice,
  title,
  users,
}: {
  approvingParentId?: string | null;
  currentUserId: string;
  onApproveParent?: (parentId: string) => void;
  onDeleteUser: (userId: string) => Promise<boolean>;
  onRefresh: () => void;
  setNotice: (message: string) => void;
  title: string;
  users: Profile[];
}) {
  const { isRTL, translate } = useLanguage();
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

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
                onCancel={() => setEditingUserId(null)}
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
                    setEditingUserId((current) => (current === user.id ? null : user.id))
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
  onRefresh,
  setNotice,
}: {
  actor: Profile;
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const roleOptions = useMemo<UserRole[]>(
    () => (actor.role === "director" ? ["parent", "teacher", "admin"] : ["parent"]),
    [actor.role],
  );
  const [role, setRole] = useState<UserRole>(roleOptions[0]);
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
      {!webApiUrl ? (
        <InlineNotice message="Set EXPO_PUBLIC_WEB_API_URL to your web app URL before creating users from mobile." />
      ) : null}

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
        placeholder="+213..."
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
