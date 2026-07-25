import { supabase } from "./supabase";

export async function markAnnouncementSeen(announcementId: string) {
  const { error } = await supabase.rpc("mark_announcement_seen", {
    target_announcement_id: announcementId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function markAbsenceSeen(absenceId: string) {
  const { error } = await supabase.rpc("mark_absence_seen", {
    target_absence_id: absenceId,
  });

  if (error) {
    throw new Error(error.message);
  }
}
