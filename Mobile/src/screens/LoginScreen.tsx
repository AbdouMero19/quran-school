import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";

import { ChoiceRow, Field, InlineNotice, PrimaryButton, SmallButton } from "../components/ui";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { StudentGender } from "../types";

export function LoginScreen({ notice }: { notice: string }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [childFirstName, setChildFirstName] = useState("");
  const [childLastName, setChildLastName] = useState("");
  const [childGender, setChildGender] = useState<StudentGender>("male");
  const [childDateOfBirth, setChildDateOfBirth] = useState("");
  const [secondaryParentEmail, setSecondaryParentEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedSecondaryParentEmail = secondaryParentEmail.trim().toLowerCase();
  const canSignIn = normalizedEmail.includes("@") && password.length > 0;
  const canSignUp =
    fullName.trim().length > 1 &&
    normalizedEmail.includes("@") &&
    password.length >= 6 &&
    childFirstName.trim().length > 1 &&
    childLastName.trim().length > 1;

  const handleLogin = async () => {
    if (!canSignIn) {
      setErrorMessage("Enter your email and password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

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
        "Enter parent details, a valid email, child name, and a password with at least 6 characters.",
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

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
      phone_number: null,
      is_active: true,
    });

    if (profileError) {
      setErrorMessage(profileError.message);
      setIsSubmitting(false);
      return;
    }

    const { data: student, error: studentError } = await supabase
      .from("students")
      .insert({
        first_name: childFirstName.trim(),
        last_name: childLastName.trim(),
        date_of_birth: childDateOfBirth.trim() || null,
        gender: childGender,
        parent_id: userId,
        status: "active",
      })
      .select("id")
      .single();

    if (studentError) {
      setErrorMessage(studentError.message);
      setIsSubmitting(false);
      return;
    }

    const links = [
      {
        student_id: student.id,
        parent_id: userId,
        relationship: "Primary parent",
        is_primary: true,
      },
    ];

    const { error: linkError } = await supabase.from("student_parents").insert(links);

    if (linkError) {
      setErrorMessage(linkError.message);
      setIsSubmitting(false);
      return;
    }

    if (normalizedSecondaryParentEmail) {
      const { error: secondaryLinkError } = await supabase.rpc(
        "link_secondary_parent_by_email",
        {
          target_email: normalizedSecondaryParentEmail,
          target_student_id: student.id,
        },
      );

      if (secondaryLinkError) {
        setErrorMessage(
          `Account created, but secondary parent was not linked: ${secondaryLinkError.message}`,
        );
      }
    }

    setIsSubmitting(false);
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
        <View style={styles.loginPanel}>
          <Text style={styles.appNameLarge}>Quran School</Text>
          <Text style={styles.sectionSubtitle}>
            {mode === "signin"
              ? "Sign in with your email address."
              : "Create a parent account and register your child."}
          </Text>

          {notice ? <InlineNotice message={notice} /> : null}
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
              <View style={styles.fieldRow}>
                <Field
                  label="Child first name"
                  onChangeText={setChildFirstName}
                  value={childFirstName}
                />
                <Field
                  label="Child last name"
                  onChangeText={setChildLastName}
                  value={childLastName}
                />
              </View>
              <ChoiceRow
                choices={[
                  { label: "Male", value: "male" },
                  { label: "Female", value: "female" },
                ]}
                label="Child gender"
                onChange={(value) => setChildGender(value as StudentGender)}
                value={childGender}
              />
              <Field
                label="Child date of birth"
                onChangeText={setChildDateOfBirth}
                placeholder="YYYY-MM-DD"
                value={childDateOfBirth}
              />
              <Field
                autoCapitalize="none"
                keyboardType="email-address"
                label="Secondary parent email"
                onChangeText={setSecondaryParentEmail}
                placeholder="Optional existing parent email"
                value={secondaryParentEmail}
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
              setMode((value) => (value === "signin" ? "signup" : "signin"));
            }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
