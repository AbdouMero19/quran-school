import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Field, PrimaryButton, Section } from "../components/ui";
import { roleLabels } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { Profile } from "../types";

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
  const [phoneNumber, setPhoneNumber] = useState(profile.phone_number ?? "");
  const [email, setEmail] = useState("");
  const [originalEmail, setOriginalEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFullName(profile.full_name);
    setPhoneNumber(profile.phone_number ?? "");
  }, [profile.full_name, profile.phone_number]);

  useEffect(() => {
    let isMounted = true;

    void supabase.auth.getUser().then(({ data }) => {
      if (isMounted) {
        const currentEmail = data.user?.email ?? "";
        setEmail(currentEmail);
        setOriginalEmail(currentEmail);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async () => {
    if (fullName.trim().length < 2 || !email.trim().includes("@")) {
      setNotice("Enter a valid name and email.");
      return;
    }

    setIsSaving(true);
    setNotice("");
    const { error: profileError } = await supabase.rpc("update_my_profile", {
      new_full_name: fullName.trim(),
      new_phone_number: phoneNumber.trim() || null,
    });

    if (profileError) {
      setNotice(profileError.message);
      setIsSaving(false);
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailChanged = normalizedEmail !== originalEmail.toLowerCase();

    if (emailChanged) {
      const { error: emailError } = await supabase.auth.updateUser({
        email: normalizedEmail,
      });

      if (emailError) {
        setNotice(emailError.message);
        setIsSaving(false);
        return;
      }
    }

    await onProfileUpdated();
    setOriginalEmail(normalizedEmail);
    setNotice(
      emailChanged
        ? "Profile updated. Check your email to confirm the new address."
        : "Profile updated.",
    );
    setIsSaving(false);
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
