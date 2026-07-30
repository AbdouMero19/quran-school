import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

import { AnnouncementCard } from "../components/cards";
import { EmptyState, Section, SmallButton } from "../components/ui";
import { useLanguage } from "../i18n/LanguageContext";
import { markAnnouncementSeen } from "../lib/readReceipts";
import { getHomeItems, type TabItem } from "../navigation/tabs";
import { styles } from "../theme/styles";
import type { AppData, Profile, TabKey } from "../types";

function getCurrentWeekBounds() {
  const now = new Date();
  const weekStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - now.getDay(),
  );
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);

  return { weekEnd, weekStart };
}

function HomeTile({
  item,
  notificationCount,
  onPress,
}: {
  item: TabItem;
  notificationCount: number;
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
        notificationCount > 0 && styles.homeTileAccent,
        pressed && styles.homeTilePressed,
      ]}
    >
      {notificationCount > 0 ? (
        <View style={styles.homeTileBadge}>
          <Text style={styles.homeTileBadgeText}>
            {notificationCount > 99 ? "99+" : notificationCount}
          </Text>
        </View>
      ) : null}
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
  onRefresh,
  onSelectTab,
  profile,
  setNotice,
}: {
  data: AppData;
  onRefresh: () => void;
  onSelectTab: (tab: TabKey) => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const { isRTL } = useLanguage();
  const homeItems = getHomeItems(profile.role);
  const announcementReadIds = new Set(
    data.announcementReads
      .filter((receipt) => receipt.user_id === profile.id)
      .map((receipt) => receipt.announcement_id),
  );
  const absenceReadIds = new Set(
    data.absenceReads
      .filter((receipt) => receipt.parent_id === profile.id)
      .map((receipt) => receipt.absence_id),
  );
  const unreadAnnouncementCount = data.announcements.filter(
    (announcement) =>
      announcement.is_published === true &&
      !announcementReadIds.has(announcement.id),
  ).length;
  const unreadAbsenceCount =
    profile.role === "parent"
      ? data.absences.filter((absence) => !absenceReadIds.has(absence.id)).length
      : 0;
  const { weekEnd, weekStart } = getCurrentWeekBounds();
  const recentAnnouncements = data.announcements
    .filter((announcement) => {
      if (announcement.is_published !== true) {
        return false;
      }

      const announcementDate = new Date(announcement.published_at ?? "");

      return (
        !Number.isNaN(announcementDate.getTime()) &&
        announcementDate >= weekStart &&
        announcementDate < weekEnd
      );
    })
    .slice(0, 2);
  const notificationCounts: Partial<Record<TabKey, number>> = {
    announcements: unreadAnnouncementCount,
    absences: unreadAbsenceCount,
  };

  const handleAnnouncementSeen = async (announcementId: string) => {
    try {
      await markAnnouncementSeen(announcementId);
      onRefresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not mark announcement as seen.",
      );
    }
  };

  return (
    <View style={styles.homeScreen}>
      <View style={[styles.homeGrid, isRTL && styles.rtlRow]}>
        {homeItems.map((item) => (
          <HomeTile
            item={item}
            key={item.key}
            notificationCount={notificationCounts[item.key] ?? 0}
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
        title="This week's announcements"
      >
        {recentAnnouncements.length === 0 ? (
          <EmptyState text="No announcements this week." />
        ) : (
          recentAnnouncements.map((announcement) => (
            <AnnouncementCard
              announcement={announcement}
              data={data}
              isUnread={!announcementReadIds.has(announcement.id)}
              key={announcement.id}
              onPress={
                announcementReadIds.has(announcement.id)
                  ? undefined
                  : () => void handleAnnouncementSeen(announcement.id)
              }
            />
          ))
        )}
      </Section>
    </View>
  );
}
