import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";

import { Field, InlineNotice, PrimaryButton } from "../components/ui";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";

export function LoginScreen({ notice }: { notice: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const canSubmit = email.trim().length > 3 && password.length > 0;

  const handleLogin = async () => {
    if (!canSubmit) {
      setErrorMessage("Enter a valid email and password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMessage(error.message);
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
          <Text style={styles.sectionSubtitle}>Sign in with your school account.</Text>

          {notice ? <InlineNotice message={notice} /> : null}
          {errorMessage ? <InlineNotice tone="danger" message={errorMessage} /> : null}

          <Field
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            label="Email"
            onChangeText={setEmail}
            returnKeyType="next"
            textContentType="emailAddress"
            value={email}
          />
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
            label={isSubmitting ? "Signing in..." : "Sign in"}
            onPress={handleLogin}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
