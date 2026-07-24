import { AnnouncementsScreen } from "../screens/AnnouncementsScreen";
import { ClassesScreen } from "../screens/ClassesScreen";
import { GradesScreen } from "../screens/GradesScreen";
import { OverviewScreen } from "../screens/OverviewScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { ScheduleScreen } from "../screens/ScheduleScreen";
import { StudentsScreen } from "../screens/StudentsScreen";
import { UsersScreen } from "../screens/UsersScreen";
import type { AppData, Profile, TabKey } from "../types";
import { CenteredState } from "../components/ui";

type ScreenRouterProps = {
  activeTab: TabKey;
  data: AppData;
  isLoading: boolean;
  onRefresh: () => void;
  onProfileUpdated: () => Promise<void>;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function ScreenRouter({
  activeTab,
  data,
  isLoading,
  onRefresh,
  onProfileUpdated,
  profile,
  setNotice,
}: ScreenRouterProps) {
  if (isLoading && data.classes.length === 0 && data.students.length === 0) {
    return <CenteredState title="Loading data" body="Fetching your school records." />;
  }

  if (activeTab === "overview") {
    return <OverviewScreen data={data} profile={profile} />;
  }

  if (activeTab === "students" || activeTab === "children") {
    return (
      <StudentsScreen
        data={data}
        onRefresh={onRefresh}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "users") {
    return (
      <UsersScreen
        data={data}
        onRefresh={onRefresh}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "classes") {
    return (
      <ClassesScreen
        data={data}
        onRefresh={onRefresh}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "schedule") {
    return (
      <ScheduleScreen
        data={data}
        onRefresh={onRefresh}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "grades") {
    return (
      <GradesScreen
        data={data}
        onRefresh={onRefresh}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "profile") {
    return (
      <ProfileScreen
        onProfileUpdated={onProfileUpdated}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  return (
    <AnnouncementsScreen
      data={data}
      onRefresh={onRefresh}
      profile={profile}
      setNotice={setNotice}
    />
  );
}
