import { supabase, supabaseAnonKey, supabaseUrl } from "./supabase";

type SchoolNotificationRequest =
  | { announcementId: string; type: "announcement" }
  | { absenceId: string; type: "absence" };

type NotificationResponse = {
  error?: string;
  message?: string;
};

export async function sendSchoolNotification(
  request: SchoolNotificationRequest,
) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Your session expired. Sign in again.");
  }

  const response = await fetch(
    `${supabaseUrl}/functions/v1/send-school-notification`,
    {
      method: "POST",
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    },
  );
  const responseText = await response.text();
  let payload: NotificationResponse = {};

  try {
    payload = responseText
      ? (JSON.parse(responseText) as NotificationResponse)
      : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new Error(
      payload.error ||
        payload.message ||
        responseText ||
        `Notification delivery failed (HTTP ${response.status}).`,
    );
  }
}
