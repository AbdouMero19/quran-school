import { AnnouncementsScreen } from "../screens/AnnouncementsScreen";
import { AbsencesScreen } from "../screens/AbsencesScreen";
import { AttendanceScreen } from "../screens/AttendanceScreen";
import { ClassesScreen } from "../screens/ClassesScreen";
import { GradesScreen } from "../screens/GradesScreen";
import { OverviewScreen } from "../screens/OverviewScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { ScheduleScreen } from "../screens/ScheduleScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { StudentsScreen } from "../screens/StudentsScreen";
import { UsersScreen } from "../screens/UsersScreen";
import type {
  AppData,
  Profile,
  ScreenNavigationTarget,
  TabKey,
} from "../types";
import { CenteredState } from "../components/ui";
import { isStaff } from "../utils/school";

type ScreenRouterProps = {
  activeTab: TabKey;
  data: AppData;
  isLoading: boolean;
  navigationTarget: ScreenNavigationTarget | null;
  onNavigate: (target: ScreenNavigationTarget) => void;
  onSelectTab: (tab: TabKey) => void;
  onRefresh: () => void;
  onScrollToTop: () => void;
  onProfileUpdated: () => Promise<void>;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function ScreenRouter({
  activeTab,
  data,
  isLoading,
  navigationTarget,
  onNavigate,
  onSelectTab,
  onRefresh,
  onScrollToTop,
  onProfileUpdated,
  profile,
  setNotice,
}: ScreenRouterProps) {
  if (isLoading && data.classes.length === 0 && data.students.length === 0) {
    return <CenteredState title="Loading data" body="Fetching your school records." />;
  }

  if (activeTab === "overview") {
    return (
      <OverviewScreen
        data={data}
        onRefresh={onRefresh}
        onSelectTab={onSelectTab}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "students") {
    return (
      <StudentsScreen
        data={data}
        initialClassFilter={
          navigationTarget?.tab === "students"
            ? navigationTarget.classId
            : undefined
        }
        onAddStudentGrade={(studentId) =>
          onNavigate({ createGrade: true, studentId, tab: "grades" })
        }
        onOpenStudentAbsences={(studentId) =>
          onNavigate({ studentId, tab: "absences" })
        }
        onOpenStudentGrades={(studentId) =>
          onNavigate({ studentId, tab: "grades" })
        }
        onCreateParent={() =>
          onNavigate({ createRole: "parent", tab: "users" })
        }
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "users") {
    return (
      <UsersScreen
        data={data}
        initialCreateRole={
          navigationTarget?.tab === "users"
            ? navigationTarget.createRole
            : undefined
        }
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "classes") {
    return (
      <ClassesScreen
        data={data}
        onOpenClassAnnouncements={(classId) =>
          onNavigate({ classId, tab: "announcements" })
        }
        onOpenClassStudents={(classId) =>
          onNavigate({ classId, tab: "students" })
        }
        onOpenClassGrades={(classId) =>
          onNavigate({ classId, tab: "grades" })
        }
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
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
        initialCreateGrade={
          navigationTarget?.tab === "grades"
            ? navigationTarget.createGrade
            : undefined
        }
        initialClassFilter={
          navigationTarget?.tab === "grades"
            ? navigationTarget.classId
            : undefined
        }
        initialStudentId={
          navigationTarget?.tab === "grades"
            ? navigationTarget.studentId
            : undefined
        }
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "attendance" && isStaff(profile.role)) {
    return (
      <AttendanceScreen
        data={data}
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
        profile={profile}
        setNotice={setNotice}
      />
    );
  }

  if (activeTab === "absences") {
    return (
      <AbsencesScreen
        data={data}
        initialClassFilter={
          navigationTarget?.tab === "absences"
            ? navigationTarget.classId
            : undefined
        }
        initialStudentId={
          navigationTarget?.tab === "absences"
            ? navigationTarget.studentId
            : undefined
        }
        onRefresh={onRefresh}
        onScrollToTop={onScrollToTop}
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

  if (
    activeTab === "stats" &&
    (profile.role === "director" || profile.role === "admin")
  ) {
    return <StatsScreen data={data} />;
  }

  return (
    <AnnouncementsScreen
      data={data}
      initialClassFilter={
        navigationTarget?.tab === "announcements"
          ? navigationTarget.classId
          : undefined
      }
      onRefresh={onRefresh}
      onScrollToTop={onScrollToTop}
      profile={profile}
      setNotice={setNotice}
    />
  );
}
