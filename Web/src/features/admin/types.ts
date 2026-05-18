import type { Profile, SchoolData } from "@/lib/types";

export type ViewKey =
  | "dashboard"
  | "users"
  | "students"
  | "classes"
  | "announcements";

export type MutatingViewProps = {
  data: SchoolData;
  onCreated: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
};

export type ActorViewProps = MutatingViewProps & {
  actor: Profile;
};
