import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import {
  ChoiceRow,
  EmptyState,
  Field,
  InlineNotice,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { roleLabels } from "../constants/school";
import { createUserFromMobile, webApiUrl } from "../lib/usersApi";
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
  const staff = data.profiles.filter((person) => person.role !== "parent");
  const parents = data.profiles.filter((person) => person.role === "parent");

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
            {staff.length > 0 ? <UserGroup title="Staff" users={staff} /> : null}
            {parents.length > 0 ? <UserGroup title="Parents" users={parents} /> : null}
          </>
        )}
      </Section>
    </View>
  );
}

function UserGroup({ title, users }: { title: string; users: Profile[] }) {
  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>{title}</Text>
      <View style={styles.stackSmall}>
        {users.map((user) => (
          <View key={user.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{user.full_name}</Text>
              <Text style={styles.badgeText}>{roleLabels[user.role]}</Text>
            </View>
            <Text style={styles.itemMeta}>Phone: {user.phone_number ?? "No phone"}</Text>
            <Text style={styles.itemMeta}>
              Account: {user.is_active === false ? "Inactive" : "Active"}
            </Text>
          </View>
        ))}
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
