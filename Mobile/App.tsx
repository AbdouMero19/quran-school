import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import { AppFrame } from "./src/components/AppFrame";
import { CenteredState, InlineNotice } from "./src/components/ui";
import { roleLabels } from "./src/constants/school";
import { createDemoData } from "./src/data/demoData";
import { emptyData, fetchSchoolData, fetchUserProfile } from "./src/lib/schoolData";
import { hasSupabaseCredentials, supabase } from "./src/lib/supabase";
import { ScreenRouter } from "./src/navigation/ScreenRouter";
import { getTabs } from "./src/navigation/tabs";
import { LoginScreen } from "./src/screens/LoginScreen";
import { styles } from "./src/theme/styles";
import type { AppData, Profile, TabKey } from "./src/types";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<AppData>(emptyData);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [isBooting, setIsBooting] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [notice, setNotice] = useState("");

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
    async (userId: string) => {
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

        setProfile(profileRow);
        setActiveTab(profileRow.role === "parent" ? "children" : "overview");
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

  useEffect(() => {
    let isMounted = true;

    const boot = async () => {
      const { data: sessionData } = await supabase.auth.getSession();

      if (!isMounted) {
        return;
      }

      setSession(sessionData.session);
      if (sessionData.session?.user.id) {
        await loadProfile(sessionData.session.user.id);
      }
      setIsBooting(false);
    };

    void boot();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);

      if (nextSession?.user.id) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
        setData(emptyData);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const handleRefresh = () => {
    if (profile) {
      void loadData(profile);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setData(emptyData);
    setNotice("");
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
        <LoginScreen notice={notice} />
      </AppFrame>
    );
  }

  const tabs = getTabs(profile.role);

  return (
    <AppFrame>
      <View style={styles.appShell}>
        <View style={styles.topBar}>
          <View style={styles.identityBlock}>
            <Text style={styles.appName}>Quran School</Text>
            <Text style={styles.mutedText}>
              {profile.full_name} - {roleLabels[profile.role]}
            </Text>
          </View>
          <Pressable onPress={handleSignOut} style={styles.ghostButton}>
            <Text style={styles.ghostButtonText}>Sign out</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabScroller}
          contentContainerStyle={styles.tabRow}
        >
          {tabs.map((tab) => (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabButton,
                activeTab === tab.key && styles.tabButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === tab.key && styles.tabButtonTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {notice ? (
          <View style={styles.noticeWrap}>
            <InlineNotice message={notice} />
          </View>
        ) : null}

        <ScrollView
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
            onRefresh={handleRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        </ScrollView>
      </View>
    </AppFrame>
  );
}
