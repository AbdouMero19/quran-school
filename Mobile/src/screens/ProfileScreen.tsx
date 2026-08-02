import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Field, PrimaryButton, Section } from "../components/ui";
import { roleLabels } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { updateUserFromMobile } from "../lib/usersApi";
import { styles } from "../theme/styles";
import type { Profile } from "../types";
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

  useEffect(() => {
    setFullName(profile.full_name);
    setPhoneNumber(toLocalAlgerianPhone(profile.phone_number));
  }, [profile.full_name, profile.phone_number]);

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
    </View>
  );
}
