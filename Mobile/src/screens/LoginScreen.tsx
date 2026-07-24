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
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";

export function LoginScreen({
  notice,
  onRegistrationSubmitted,
}: {
  notice: string;
  onRegistrationSubmitted: (userId: string) => Promise<void>;
}) {
  const { isRTL, translate } = useLanguage();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const normalizedEmail = email.trim().toLowerCase();
  const canSignIn = normalizedEmail.includes("@") && password.length > 0;
  const canSignUp =
    fullName.trim().length > 1 &&
    normalizedEmail.includes("@") &&
    phoneNumber.trim().length >= 8 &&
    password.length >= 6;

  const handleLogin = async () => {
    if (!canSignIn) {
      setErrorMessage("Enter your email and password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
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
        "Enter your name, email, full phone number, and a password with at least 6 characters.",
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role: "parent",
        },
      },
    });

    if (signUpError) {
      setErrorMessage(signUpError.message);
      setIsSubmitting(false);
      return;
    }

    const userId = signUpData.user?.id;

    if (!userId || !signUpData.session) {
      setErrorMessage(
        "Account created. Confirm the email address if Supabase asks for verification, then sign in.",
      );
      setIsSubmitting(false);
      return;
    }

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      role: "parent",
      full_name: fullName.trim(),
      phone_number: phoneNumber.trim(),
      is_active: false,
    });

    if (profileError) {
      setErrorMessage(profileError.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setSuccessMessage(
      "Parent registration submitted. A director or admin must approve your account before you can register children.",
    );
    await onRegistrationSubmitted(userId);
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
              ? translate("Sign in with your email address.")
              : translate("Create your parent account. You can register children after approval.")}
          </Text>

          {notice ? <InlineNotice message={notice} /> : null}
          {successMessage ? <InlineNotice message={successMessage} /> : null}
          {errorMessage ? <InlineNotice tone="danger" message={errorMessage} /> : null}

          <Field
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            label="Email"
            onChangeText={setEmail}
            placeholder="parent@example.com"
            returnKeyType="next"
            textContentType="emailAddress"
            value={email}
          />
          {mode === "signup" ? (
            <>
              <Field label="Parent full name" onChangeText={setFullName} value={fullName} />
              <Field
                keyboardType="phone-pad"
                label="Full phone number"
                onChangeText={setPhoneNumber}
                placeholder="+213..."
                value={phoneNumber}
              />
            </>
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
