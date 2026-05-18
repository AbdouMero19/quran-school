"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

import { fetchProfile, fetchSchoolData } from "@/lib/data";
import { canAccessAdminWeb } from "@/lib/school";
import { hasSupabaseConfig, supabase } from "@/lib/supabase";
import type { Profile, SchoolData } from "@/lib/types";
import { AdminShell } from "./components/AdminShell";
import { LoginView } from "./components/LoginView";
import { emptyData } from "./constants";
import type { ViewKey } from "./types";
import { AnnouncementsView } from "./views/AnnouncementsView";
import { ClassesView } from "./views/ClassesView";
import { DashboardView } from "./views/DashboardView";
import { StudentsView } from "./views/StudentsView";
import { UsersView } from "./views/UsersView";

export function AdminConsole() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<SchoolData>(emptyData);
  const [view, setView] = useState<ViewKey>("dashboard");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setError("");
    setNotice("");
    setIsLoading(true);

    try {
      setData(await fetchSchoolData());
    } catch (loadError) {
      const message =
        loadError instanceof Error ? loadError.message : "Could not load school data.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadProfile = useCallback(
    async (userId: string) => {
      setError("");
      setIsLoading(true);

      try {
        const row = await fetchProfile(userId);

        if (!row) {
          setProfile(null);
          setError("This account does not have a profile row yet.");
          return;
        }

        if (!canAccessAdminWeb(row.role)) {
          setProfile(null);
          setError("This web dashboard is only for directors and admins.");
          await supabase.auth.signOut();
          return;
        }

        setProfile(row);
        await loadData();
      } catch (profileError) {
        const message =
          profileError instanceof Error
            ? profileError.message
            : "Could not load your profile.";
        setProfile(null);
        setError(message);
      } finally {
        setIsLoading(false);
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
      } else {
        setIsLoading(false);
      }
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

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setData(emptyData);
    setNotice("");
    setError("");
  };

  if (!hasSupabaseConfig) {
    return (
      <main className="auth-page">
        <div className="auth-panel">
          <h1 className="brand-title">Missing Supabase config</h1>
          <p className="muted">
            Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in
            Web/.env.local.
          </p>
        </div>
      </main>
    );
  }

  if (!session || !profile) {
    return (
      <LoginView
        error={error}
        isLoading={isLoading}
        notice={notice}
        setError={setError}
      />
    );
  }

  return (
    <AdminShell
      activeView={view}
      error={error}
      isLoading={isLoading}
      notice={notice}
      onRefresh={loadData}
      onSignOut={handleSignOut}
      profile={profile}
      setView={setView}
    >
      {view === "dashboard" ? <DashboardView data={data} /> : null}
      {view === "users" ? (
        <UsersView
          actor={profile}
          data={data}
          onCreated={loadData}
          setError={setError}
          setNotice={setNotice}
        />
      ) : null}
      {view === "students" ? (
        <StudentsView
          data={data}
          onCreated={loadData}
          setError={setError}
          setNotice={setNotice}
        />
      ) : null}
      {view === "classes" ? (
        <ClassesView
          data={data}
          onCreated={loadData}
          setError={setError}
          setNotice={setNotice}
        />
      ) : null}
      {view === "announcements" ? (
        <AnnouncementsView
          actor={profile}
          data={data}
          onCreated={loadData}
          setError={setError}
          setNotice={setNotice}
        />
      ) : null}
    </AdminShell>
  );
}
