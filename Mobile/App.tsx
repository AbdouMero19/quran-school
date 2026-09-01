import type { Session } from "@supabase/supabase-js";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import { AppFrame } from "./src/components/AppFrame";
import { LanguageToggle } from "./src/components/LanguageToggle";
import {
  CenteredState,
  ChoiceRow,
  InlineNotice,
  PrimaryButton,
  SmallButton,
} from "./src/components/ui";
import { roleLabels, schoolName } from "./src/constants/school";
import { createDemoData } from "./src/data/demoData";
import { LanguageProvider, useLanguage } from "./src/i18n/LanguageContext";
import {
  emptyData,
  fetchSchoolData,
  fetchUserProfile,
  selectCurrentUserRole,
} from "./src/lib/schoolData";
import {
  registerForPushNotifications,
  unregisterCurrentPushToken,
} from "./src/lib/pushNotifications";
import { hasSupabaseCredentials, supabase } from "./src/lib/supabase";
import { useNetworkStatus } from "./src/hooks/useNetworkStatus";
import { ScreenRouter } from "./src/navigation/ScreenRouter";
import { getTabs } from "./src/navigation/tabs";
import { LoginScreen } from "./src/screens/LoginScreen";
import { NoInternetScreen } from "./src/screens/NoInternetScreen";
import { styles } from "./src/theme/styles";
import type {
  AppData,
  Profile,
  ScreenNavigationTarget,
  TabKey,
  UserRole,
} from "./src/types";

function SchoolApp() {
  const { translate } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<AppData>(emptyData);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [navigationTarget, setNavigationTarget] =
    useState<ScreenNavigationTarget | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [notice, setNotice] = useState("");
  const [availableRoles, setAvailableRoles] = useState<UserRole[]>([]);
  const [roleChoice, setRoleChoice] = useState<UserRole | null>(null);
  const [isChoosingRole, setIsChoosingRole] = useState(false);
  const [isSelectingRole, setIsSelectingRole] = useState(false);
  const [roleSelectionError, setRoleSelectionError] = useState("");
  const contentScrollRef = useRef<ScrollView>(null);

  const { checkConnection, isChecking: isCheckingNetwork, isOffline } =
    useNetworkStatus();
  const previousOfflineRef = useRef(false);

  const loadData = useCallback(async (currentProfile: Profile) => {
    setIsLoadingData(true);
    setNotice("");

    try {
      setData(await fetchSchoolData(currentProfile));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not load school data.";
      setData(createDemoData(currentProfile));
      setNotice(`Showing local demo data only. Supabase read failed: ${message}`);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  const loadProfile = useCallback(
    async (userId: string, requireRoleSelection = true) => {
      setIsLoadingData(true);
      setNotice("");

      try {
        const profileRow = await fetchUserProfile(userId);

        if (!profileRow) {
          setProfile(null);
          setData(emptyData);
          setNotice(
            "This login works, but it does not have a profile row yet. Add a matching row in the profiles table.",
          );
          return;
        }

        const activeRoles = (profileRow.role_memberships ?? [])
          .filter((membership) => membership.is_active)
          .map((membership) => membership.role);

        setAvailableRoles(activeRoles);
        setProfile(profileRow);
        setNavigationTarget(null);
        setActiveTab("overview");

        if (requireRoleSelection && activeRoles.length > 1) {
          setRoleChoice(
            activeRoles.includes(profileRow.role) ? profileRow.role : activeRoles[0],
          );
          setIsChoosingRole(true);
          setData(emptyData);
          return;
        }

        setIsChoosingRole(false);

        if (profileRow.role === "parent" && profileRow.is_active === false) {
          setData(emptyData);
          return;
        }

        await loadData(profileRow);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Could not load your profile.";
        setProfile(null);
        setData(emptyData);
        setNotice(`Could not load your profile: ${message}`);
      } finally {
        setIsLoadingData(false);
      }
    },
    [loadData],
  );

  const boot = useCallback(async () => {
    setIsBooting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      setSession(sessionData.session);
      if (sessionData.session?.user.id) {
        await loadProfile(sessionData.session.user.id, true);
      }
    } catch {
      // Ignored if offline or failed
    } finally {
      setIsBooting(false);
    }
  }, [loadProfile]);

  const handleRetryConnection = useCallback(async () => {
    const isOnline = await checkConnection();
    if (isOnline) {
      if (session?.user.id) {
        if (profile) {
          void loadData(profile);
        } else {
          void loadProfile(session.user.id, false);
        }
      } else {
        void boot();
      }
    }
  }, [boot, checkConnection, loadData, loadProfile, profile, session?.user.id]);

  useEffect(() => {
    if (previousOfflineRef.current && !isOffline) {
      // Reconnected automatically
      if (session?.user.id) {
        if (profile) {
          void loadData(profile);
        } else {
          void loadProfile(session.user.id, false);
        }
      } else {
        void boot();
      }
    }
    previousOfflineRef.current = isOffline;
  }, [boot, isOffline, loadData, loadProfile, profile, session?.user.id]);

  useEffect(() => {
    let isMounted = true;

    void boot();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);

      if (event === "SIGNED_IN" && nextSession?.user.id) {
        void loadProfile(nextSession.user.id, true);
      } else {
        if (!nextSession) {
          setProfile(null);
          setData(emptyData);
          setNavigationTarget(null);
          setAvailableRoles([]);
          setIsChoosingRole(false);
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [boot, loadProfile]);

  useEffect(() => {
    if (
      !session?.user.id ||
      !profile ||
      profile.is_active === false
    ) {
      return;
    }

    void registerForPushNotifications().catch((error) => {
      console.warn("Push notification registration failed.", error);
    });
  }, [profile, session?.user.id]);

  useEffect(() => {
    if (!session?.user.id || !profile) {
      return;
    }

    const openNotification = (
      response: Notifications.NotificationResponse,
    ) => {
      const notificationData = response.notification.request.content.data;

      if (notificationData.type === "announcement") {
        setNavigationTarget(null);
        setActiveTab("announcements");
      } else if (
        notificationData.type === "absence" &&
        profile.role === "parent"
      ) {
        const studentId =
          typeof notificationData.studentId === "string"
            ? notificationData.studentId
            : undefined;
        setNavigationTarget({ studentId, tab: "absences" });
        setActiveTab("absences");
      }
    };

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          openNotification(response);
          void Notifications.clearLastNotificationResponseAsync();
        }
      })
      .catch((error) => {
        console.warn("Notification response handling is unavailable.", error);
      });

    try {
      const subscription =
        Notifications.addNotificationResponseReceivedListener(openNotification);
      return () => subscription.remove();
    } catch (error) {
      console.warn("Notification response listening is unavailable.", error);
      return;
    }
  }, [profile, session?.user.id]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!session || !profile || activeTab === "overview") {
          return false;
        }

        setNavigationTarget(null);
        setActiveTab("overview");
        return true;
      },
    );

    return () => subscription.remove();
  }, [activeTab, profile, session]);

  const handleRefresh = () => {
    if (profile) {
      void loadData(profile);
    }
  };

  const handleProfileUpdated = async () => {
    if (!session?.user.id) {
      return;
    }

    const updatedProfile = await fetchUserProfile(session.user.id);

    if (!updatedProfile) {
      throw new Error("Your profile could not be reloaded.");
    }

    setProfile(updatedProfile);
    await loadData(updatedProfile);
  };

  const handleRoleSelected = async () => {
    if (!session?.user.id || !roleChoice) {
      return;
    }

    setIsSelectingRole(true);
    setRoleSelectionError("");

    try {
      await selectCurrentUserRole(roleChoice);
      const selectedProfile = await fetchUserProfile(session.user.id);

      if (!selectedProfile) {
        throw new Error("Your profile could not be reloaded.");
      }

      setProfile(selectedProfile);
      setIsChoosingRole(false);
      setNavigationTarget(null);
      setActiveTab("overview");
      await loadData(selectedProfile);
    } catch (error) {
      setRoleSelectionError(
        error instanceof Error ? error.message : "Could not select this role.",
      );
    } finally {
      setIsSelectingRole(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await unregisterCurrentPushToken();
    } catch (error) {
      console.warn("Push token removal failed.", error);
    }

    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setData(emptyData);
    setNotice("");
    setAvailableRoles([]);
    setIsChoosingRole(false);
  };

  if (!hasSupabaseCredentials) {
    return (
      <AppFrame>
        <CenteredState
          title="Missing Supabase config"
          body="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env."
        />
      </AppFrame>
    );
  }

  if (isOffline) {
    return (
      <AppFrame>
        <NoInternetScreen
          isChecking={isCheckingNetwork}
          onRetry={() => void handleRetryConnection()}
        />
      </AppFrame>
    );
  }

  if (isBooting) {
    return (
      <AppFrame>
        <CenteredState title="Loading school" body="Preparing your session." />
      </AppFrame>
    );
  }

  if (!session || !profile) {
    return (
      <AppFrame>
        <LoginScreen notice={notice} onRegistrationSubmitted={loadProfile} />
      </AppFrame>
    );
  }

  if (isChoosingRole && availableRoles.length > 1) {
    return (
      <AppFrame>
        <View style={styles.pendingShell}>
          <View style={styles.pendingHeader}>
            <LanguageToggle light />
          </View>
          <View style={styles.pendingPanel}>
            <View style={styles.pendingIcon}>
              <Ionicons color="#168f7d" name="people-outline" size={42} />
            </View>
            <Text style={styles.pendingTitle}>{translate("Choose account")}</Text>
            <Text style={styles.pendingBody}>
              {translate("Choose the role you want to use for this session.")}
            </Text>
            {roleSelectionError ? (
              <InlineNotice tone="danger" message={roleSelectionError} />
            ) : null}
            <ChoiceRow
              choices={availableRoles.map((role) => ({
                label: roleLabels[role],
                value: role,
              }))}
              label="Role"
              onChange={(value) => setRoleChoice(value as UserRole)}
              value={roleChoice ?? availableRoles[0]}
            />
            <PrimaryButton
              disabled={isSelectingRole}
              label={isSelectingRole ? "Opening account..." : "Continue"}
              onPress={handleRoleSelected}
            />
            <SmallButton label="Sign out" onPress={handleSignOut} />
          </View>
        </View>
      </AppFrame>
    );
  }

  if (profile.role === "parent" && profile.is_active === false) {
    return (
      <AppFrame>
        <View style={styles.pendingShell}>
          <View style={styles.pendingHeader}>
            <LanguageToggle light />
          </View>
          <View style={styles.pendingPanel}>
            <View style={styles.pendingIcon}>
              <Ionicons color="#168f7d" name="time-outline" size={42} />
            </View>
            <Text style={styles.pendingTitle}>{translate("Registration pending")}</Text>
            <Text style={styles.pendingBody}>
              {translate(
                "Your parent account is waiting for approval from a director or admin.",
              )}
            </Text>
            <PrimaryButton
              label="Check approval"
              onPress={() => void loadProfile(session.user.id)}
            />
            <SmallButton label="Sign out" onPress={handleSignOut} />
          </View>
        </View>
      </AppFrame>
    );
  }

  const tabs = getTabs(profile.role);

  return (
    <AppFrame>
      <View style={styles.appShell}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel={translate("Sign out")}
            onPress={handleSignOut}
            style={styles.headerIconButton}
          >
            <Ionicons color="#ffffff" name="log-out-outline" size={22} />
          </Pressable>
          <View style={styles.identityBlock}>
            <Text style={styles.appName}>
              {schoolName}
            </Text>
            <Text style={styles.headerMeta}>
              {profile.full_name} - {translate(roleLabels[profile.role])}
            </Text>
          </View>
          <LanguageToggle light />
        </View>

        <View style={styles.contentSurface}>
          {notice ? (
            <View style={styles.noticeWrap}>
              <InlineNotice message={notice} />
            </View>
          ) : null}

          <ScrollView
            ref={contentScrollRef}
            style={styles.content}
            contentContainerStyle={styles.contentInner}
            refreshControl={
              <RefreshControl refreshing={isLoadingData} onRefresh={handleRefresh} />
            }
          >
            <ScreenRouter
              activeTab={activeTab}
              data={data}
              isLoading={isLoadingData}
              navigationTarget={navigationTarget}
              onNavigate={(target) => {
                setNavigationTarget(target);
                setActiveTab(target.tab);
              }}
              onSelectTab={(tab) => {
                setNavigationTarget(null);
                setActiveTab(tab);
              }}
              onProfileUpdated={handleProfileUpdated}
              onRefresh={handleRefresh}
              onScrollToTop={() =>
                contentScrollRef.current?.scrollTo({ animated: true, y: 0 })
              }
              profile={profile}
              setNotice={setNotice}
            />
          </ScrollView>

          {activeTab !== "overview" ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabScroller}
              contentContainerStyle={styles.tabRow}
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;

                return (
                  <Pressable
                    accessibilityLabel={translate(tab.label)}
                    key={tab.key}
                    onPress={() => {
                      setNavigationTarget(null);
                      setActiveTab(tab.key);
                    }}
                    style={[styles.tabButton, isActive && styles.tabButtonActive]}
                  >
                    <Ionicons
                      color={isActive ? "#ffffff" : "#bde9e1"}
                      name={tab.icon}
                      size={22}
                    />
                    <Text style={styles.tabButtonText}>{translate(tab.label)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </AppFrame>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <SchoolApp />
    </LanguageProvider>
  );
}
