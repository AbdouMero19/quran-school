import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

import { AnnouncementCard } from "../components/cards";
import { EmptyState, Section, SmallButton } from "../components/ui";
import { useLanguage } from "../i18n/LanguageContext";
import { getHomeItems, type TabItem } from "../navigation/tabs";
import { styles } from "../theme/styles";
import type { AppData, Profile, TabKey } from "../types";

function HomeTile({
  accent,
  item,
  onPress,
}: {
  accent: boolean;
  item: TabItem;
  onPress: () => void;
}) {
  const { isRTL, translate } = useLanguage();

  return (
    <Pressable
      accessibilityLabel={translate(item.label)}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.homeTile,
        accent && styles.homeTileAccent,
        pressed && styles.homeTilePressed,
      ]}
    >
      <Ionicons color="#ffffff" name={item.icon} size={38} />
      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        numberOfLines={2}
        style={[styles.homeTileLabel, isRTL && styles.homeTileLabelRtl]}
      >
        {translate(item.label)}
      </Text>
    </Pressable>
  );
}

export function OverviewScreen({
  data,
  onSelectTab,
  profile,
}: {
  data: AppData;
  onSelectTab: (tab: TabKey) => void;
  profile: Profile;
}) {
  const { isRTL } = useLanguage();
  const homeItems = getHomeItems(profile.role);
  const recentAnnouncements = data.announcements
    .filter((announcement) => announcement.is_published === true)
    .slice(0, 2);
  const accentKey = homeItems.some((item) => item.key === "stats")
    ? "stats"
    : "profile";

  return (
    <View style={styles.homeScreen}>
      <View style={[styles.homeGrid, isRTL && styles.rtlRow]}>
        {homeItems.map((item) => (
          <HomeTile
            accent={item.key === accentKey}
            item={item}
            key={item.key}
            onPress={() => onSelectTab(item.key)}
          />
        ))}
      </View>

      <Section
        action={
          <SmallButton
            label="View all"
            onPress={() => onSelectTab("announcements")}
          />
        }
        title="Recent announcements"
      >
        {recentAnnouncements.length === 0 ? (
          <EmptyState text="No announcements yet." />
        ) : (
          recentAnnouncements.map((announcement) => (
            <AnnouncementCard
              announcement={announcement}
              data={data}
              key={announcement.id}
            />
          ))
        )}
      </Section>
    </View>
  );
}
