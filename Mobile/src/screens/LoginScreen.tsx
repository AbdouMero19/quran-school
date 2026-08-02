import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";

import { LanguageToggle } from "../components/LanguageToggle";
import { Field, InlineNotice, PrimaryButton, SmallButton } from "../components/ui";
import { schoolName } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase, supabaseAnonKey, supabaseUrl } from "../lib/supabase";
import { styles } from "../theme/styles";
import { normalizeAlgerianPhone } from "../utils/phone";

export function LoginScreen({
  notice,
  onRegistrationSubmitted,
}: {
  notice: string;
  onRegistrationSubmitted: (userId: string) => Promise<void>;
}) {
  const { isRTL, translate } = useLanguage();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const canSignIn = phoneNumber.trim().length > 0 && password.length > 0;
  const canSignUp =
    fullName.trim().length > 1 &&
    phoneNumber.trim().length > 0 &&
    password.length > 0;

  const handleLogin = async () => {
    if (!canSignIn) {
      setErrorMessage("Enter your phone number and password.");
      return;
    }

    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeAlgerianPhone(phoneNumber);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Invalid phone number.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      phone: normalizedPhone,
      password,
    });

    if (error) {
      setErrorMessage(error.message);
    }

    setIsSubmitting(false);
  };

  const handleSignUp = async () => {
    if (!canSignUp) {
      setErrorMessage(
        "Enter your name, phone number, and password.",
      );
      return;
    }

    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeAlgerianPhone(phoneNumber);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Invalid phone number.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");

    const response = await fetch(`${supabaseUrl}/functions/v1/register-parent`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${supabaseAnonKey}`,
        "Content-Type": "application/json",
        apikey: supabaseAnonKey,
      },
      body: JSON.stringify({
        fullName: fullName.trim(),
        password,
        phoneNumber: normalizedPhone,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      id?: string;
    };

    if (!response.ok || !payload.id) {
      setErrorMessage(payload.error ?? "Could not create account.");
      setIsSubmitting(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      phone: normalizedPhone,
      password,
    });

    if (signInError) {
      setErrorMessage(signInError.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setSuccessMessage(
      "Parent registration submitted. A director or admin must approve your account before you can register students.",
    );
    await onRegistrationSubmitted(payload.id);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
      style={styles.loginKeyboard}
    >
      <ScrollView
        contentContainerStyle={styles.loginScrollContent}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.loginHero}>
          <View style={styles.loginHeroTop}>
            <LanguageToggle light />
          </View>
          <View style={styles.loginHeroCopy}>
            <Text style={styles.appNameLarge}>
              {translate(mode === "signin" ? "Sign in" : "Parent sign up")}
            </Text>
            <Text style={styles.loginEyebrow}>
              {schoolName}
            </Text>
          </View>
        </View>
        <View style={styles.loginPanel}>
          <Image
            accessibilityLabel={schoolName}
            resizeMode="contain"
            source={require("../../assets/icon.png")}
            style={styles.loginLogo}
          />
          <Text style={styles.loginPanelTitle}>
            {schoolName}
          </Text>
          <Text style={[styles.sectionSubtitle, isRTL && styles.rtlText]}>
            {mode === "signin"
              ? translate("Sign in with your phone number.")
              : translate("Create your parent account. You can register students after approval.")}
          </Text>

          {notice ? <InlineNotice message={notice} /> : null}
          {successMessage ? <InlineNotice message={successMessage} /> : null}
          {errorMessage ? <InlineNotice tone="danger" message={errorMessage} /> : null}

          <Field
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="phone-pad"
            label="Phone"
            onChangeText={setPhoneNumber}
            placeholder="0555555555"
            returnKeyType="next"
            textContentType="telephoneNumber"
            value={phoneNumber}
          />
          {mode === "signup" ? (
            <Field label="Parent full name" onChangeText={setFullName} value={fullName} />
          ) : null}
          <Field
            label="Password"
            onChangeText={setPassword}
            returnKeyType="done"
            secureTextEntry
            textContentType="password"
            value={password}
          />

          <PrimaryButton
            disabled={isSubmitting}
            label={
              isSubmitting
                ? mode === "signin"
                  ? "Signing in..."
                  : "Creating..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create account"
            }
            onPress={mode === "signin" ? handleLogin : handleSignUp}
          />
          <SmallButton
            label={mode === "signin" ? "Parent sign up" : "Back to sign in"}
            onPress={() => {
              setErrorMessage("");
              setSuccessMessage("");
              setMode((value) => (value === "signin" ? "signup" : "signin"));
            }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
