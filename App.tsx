import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  hasSupabaseCredentials,
  projectRef,
  supabaseUrl,
} from "./src/lib/supabase";

type ConnectionState = "idle" | "loading" | "ready" | "error";

export default function App() {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [message, setMessage] = useState(
    hasSupabaseCredentials
      ? "Supabase credentials are loaded. You can now wire queries and auth flows."
      : "Add your anon key in .env to finish the connection.",
  );

  const runSetupCheck = () => {
    if (!hasSupabaseCredentials) {
      setConnectionState("error");
      setMessage("Add your anon key in .env to finish the connection.");
      return;
    }

    setConnectionState("ready");
    setMessage(
      "Supabase credentials are loaded. The next step is connecting your screens to real tables.",
    );
  };

  useEffect(() => {
    runSetupCheck();
  }, []);

  const statusTone =
    connectionState === "ready"
      ? styles.success
      : connectionState === "error"
        ? styles.error
        : styles.pending;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.backgroundOrbTop} />
        <View style={styles.backgroundOrbBottom} />

        <View style={styles.screen}>
          <View style={styles.heroCard}>
            <Text style={styles.eyebrow}>Expo + Supabase starter</Text>
            <Text style={styles.title}>Quran School</Text>
            <Text style={styles.subtitle}>
              Your React Native app is scaffolded and pointed at the Supabase
              project you shared.
            </Text>

            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeLabel}>Project ref</Text>
                <Text style={styles.badgeValue}>{projectRef}</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeLabel}>Status</Text>
                <Text style={[styles.badgeValue, statusTone]}>
                  {connectionState.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelLabel}>Supabase URL</Text>
            <Text style={styles.panelValue}>{supabaseUrl}</Text>
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelLabel}>Setup status</Text>
            <View style={styles.statusRow}>
              <Text style={styles.panelValue}>{message}</Text>
            </View>
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelLabel}>Next step</Text>
            <Text style={styles.panelValue}>
              Start by reading from a real table or adding sign-in screens so we
              can verify app-level access against your project schema.
            </Text>
          </View>

          <Pressable onPress={runSetupCheck} style={styles.button}>
            <Text style={styles.buttonText}>Refresh setup state</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#123c33",
  },
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
  },
  backgroundOrbTop: {
    position: "absolute",
    top: -70,
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "#d7c184",
    opacity: 0.28,
  },
  backgroundOrbBottom: {
    position: "absolute",
    bottom: 40,
    left: -55,
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: "#f6f1e6",
    opacity: 0.12,
  },
  heroCard: {
    backgroundColor: "#f6f1e6",
    borderRadius: 24,
    padding: 22,
    gap: 12,
  },
  eyebrow: {
    color: "#846b2c",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: {
    color: "#123c33",
    fontSize: 34,
    fontWeight: "800",
  },
  subtitle: {
    color: "#2c4c44",
    fontSize: 16,
    lineHeight: 23,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
  },
  badge: {
    minWidth: 140,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "#efe6cf",
    gap: 4,
  },
  badgeLabel: {
    color: "#6f6341",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  badgeValue: {
    color: "#123c33",
    fontSize: 14,
    fontWeight: "700",
  },
  panel: {
    backgroundColor: "rgba(246, 241, 230, 0.95)",
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  panelLabel: {
    color: "#6f6341",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  panelValue: {
    color: "#173f36",
    fontSize: 15,
    lineHeight: 22,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  button: {
    marginTop: "auto",
    backgroundColor: "#d7c184",
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
  },
  buttonText: {
    color: "#123c33",
    fontSize: 16,
    fontWeight: "800",
  },
  success: {
    color: "#2f6f4f",
  },
  error: {
    color: "#a34f39",
  },
  pending: {
    color: "#846b2c",
  },
});
