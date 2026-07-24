import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";

import { useLanguage } from "../i18n/LanguageContext";
import { styles } from "../theme/styles";

export function LanguageToggle({ light = false }: { light?: boolean }) {
  const { language, toggleLanguage } = useLanguage();
  const nextLanguage = language === "en" ? "العربية" : "English";

  return (
    <Pressable
      accessibilityLabel={language === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
      onPress={toggleLanguage}
      style={[styles.languageButton, light && styles.languageButtonLight]}
    >
      <Ionicons color={light ? "#ffffff" : "#168f7d"} name="globe-outline" size={18} />
      <Text style={[styles.languageButtonText, light && styles.languageButtonTextLight]}>
        {nextLanguage}
      </Text>
    </Pressable>
  );
}
