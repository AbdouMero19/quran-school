import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { ChoiceRow, Field, PrimaryButton, Section } from "../components/ui";
import { roleLabels } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { updateUserFromMobile } from "../lib/usersApi";
import { selectCurrentUserRole } from "../lib/schoolData";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { Profile, UserRole } from "../types";
import { normalizeAlgerianPhone, toLocalAlgerianPhone } from "../utils/phone";

export function ProfileScreen({
  onProfileUpdated,
  profile,
  setNotice,
}: {
  onProfileUpdated: () => Promise<void>;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const { isRTL, translate } = useLanguage();
  const [fullName, setFullName] = useState(profile.full_name);
  const [phoneNumber, setPhoneNumber] = useState(toLocalAlgerianPhone(profile.phone_number));
  const [isSaving, setIsSaving] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>(profile.role);
  const [isSwitchingRole, setIsSwitchingRole] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    setFullName(profile.full_name);
    setPhoneNumber(toLocalAlgerianPhone(profile.phone_number));
    setSelectedRole(profile.role);
  }, [profile.full_name, profile.phone_number, profile.role]);

  const handleSave = async () => {
    if (fullName.trim().length < 2 || !phoneNumber.trim()) {
      setNotice("Enter a valid name and phone number.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    try {
      await updateUserFromMobile({
        fullName: fullName.trim(),
        phoneNumber: normalizeAlgerianPhone(phoneNumber),
        userId: profile.id,
      });
      await onProfileUpdated();
      setNotice("Profile updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const activeRoles = (profile.role_memberships ?? [])
    .filter((membership) => membership.is_active)
    .map((membership) => membership.role);
  const availableRoles = activeRoles.length > 0 ? activeRoles : [profile.role];

  const handleSwitchRole = async () => {
    if (selectedRole === profile.role) {
      setNotice("This role is already active.");
      return;
    }

    setIsSwitchingRole(true);
    setNotice("");
    try {
      await selectCurrentUserRole(selectedRole);
      await onProfileUpdated();
      setNotice("Role changed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not change role.");
    } finally {
      setIsSwitchingRole(false);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword) {
      setNotice("Enter a new password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }

    setIsChangingPassword(true);
    setNotice("");
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setNotice(error.message);
    } else {
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password changed successfully.");
    }

    setIsChangingPassword(false);
  };

  return (
    <View style={styles.stack}>
      <Section title="My profile">
        <View style={styles.formBox}>
          <Text style={[styles.itemMeta, isRTL && styles.rtlText]}>
            {translate("Role")}: {translate(roleLabels[profile.role])}
          </Text>
          <Field label="Full name" onChangeText={setFullName} value={fullName} />
          <Field
            keyboardType="phone-pad"
            label="Phone"
            onChangeText={setPhoneNumber}
            placeholder="0555555555"
            value={phoneNumber}
          />
          <PrimaryButton
            disabled={isSaving}
            label={isSaving ? "Saving..." : "Save changes"}
            onPress={handleSave}
          />
        </View>
      </Section>
      {availableRoles.length > 1 ? (
        <Section title="Switch role">
          <View style={styles.formBox}>
            <ChoiceRow
              choices={availableRoles.map((role) => ({
                label: roleLabels[role],
                value: role,
              }))}
              label="Available roles"
              onChange={(value) => setSelectedRole(value as UserRole)}
              value={selectedRole}
            />
            <PrimaryButton
              disabled={isSwitchingRole || selectedRole === profile.role}
              label={isSwitchingRole ? "Switching..." : "Switch role"}
              onPress={handleSwitchRole}
            />
          </View>
        </Section>
      ) : null}
      <Section title="Change password">
        <View style={styles.formBox}>
          <Field
            label="New password"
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
          <PrimaryButton
            disabled={isChangingPassword}
            label={isChangingPassword ? "Changing password..." : "Change password"}
            onPress={handleChangePassword}
          />
        </View>
      </Section>
    </View>
  );
}
