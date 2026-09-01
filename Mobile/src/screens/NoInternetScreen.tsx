import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Image, Text, View } from "react-native";

import { LanguageToggle } from "../components/LanguageToggle";
import { PrimaryButton } from "../components/ui";
import { schoolName } from "../constants/school";
import { useLanguage } from "../i18n/LanguageContext";
import { styles } from "../theme/styles";

export function NoInternetScreen({
  isChecking,
  onRetry,
}: {
  isChecking: boolean;
  onRetry: () => void;
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <View style={styles.pendingShell}>
      <View style={styles.topBar}>
        <View style={{ width: 38 }} />
        <View style={styles.identityBlock}>
          <Text style={styles.appName}>{schoolName}</Text>
        </View>
        <LanguageToggle light />
      </View>

      <View style={styles.pendingPanel}>
        <View style={[styles.pendingIcon, { borderColor: "#e06c53", backgroundColor: "#fff5f3" }]}>
          <Ionicons color="#e06c53" name="cloud-offline-outline" size={42} />
        </View>

        <View
          style={{
            alignSelf: "center",
            flexDirection: isRTL ? "row-reverse" : "row",
            alignItems: "center",
            backgroundColor: "#fee2e2",
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderRadius: 20,
            gap: 6,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: "#dc2626",
            }}
          />
          <Text
            style={{
              color: "#991b1b",
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            {translate("No internet connection")}
          </Text>
        </View>

        <Text style={[styles.pendingTitle, isRTL && styles.rtlText]}>
          {translate("Internet connection needed")}
        </Text>

        <Text style={[styles.pendingBody, isRTL && styles.rtlText]}>
          {translate(
            "An active internet connection is required to use this application. Please check your Wi-Fi or mobile data.",
          )}
        </Text>

        <View style={{ marginTop: 8, width: "100%", gap: 10 }}>
          <PrimaryButton
            disabled={isChecking}
            label={isChecking ? "Checking connection..." : "Try again"}
            onPress={onRetry}
          />
        </View>

        <Text
          style={[
            styles.pendingBody,
            { fontSize: 13, color: "#94a3b8", marginTop: 4 },
            isRTL && styles.rtlText,
          ]}
        >
          {translate("The app will automatically resume once connection is restored.")}
        </Text>
      </View>
    </View>
  );
}
