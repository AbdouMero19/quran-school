import Constants from "expo-constants";

import type { UserRole } from "../types";
import { supabase } from "./supabase";

type ExpoExtra = {
  webApiUrl?: string;
};

type ExpoConfigWithHost = {
  extra?: ExpoExtra;
  hostUri?: string;
};

type CreateUserInput = {
  email: string;
  fullName: string;
  password: string;
  phoneNumber?: string;
  role: UserRole;
};

type ApiResponse = {
  error?: string;
};

const expoConfig = (Constants.expoConfig ?? {}) as ExpoConfigWithHost;
const extra = (expoConfig.extra ?? {}) as ExpoExtra;
const configuredWebApiUrl = extra.webApiUrl?.replace(/\/$/, "") ?? "";
const expoHost = expoConfig.hostUri?.split(":")[0] ?? "";
const devWebApiUrl = expoHost ? `http://${expoHost}:3001` : "";
export const webApiUrl = configuredWebApiUrl || devWebApiUrl;

export async function createUserFromMobile(input: CreateUserInput) {
  if (!webApiUrl) {
    throw new Error(
      "Set EXPO_PUBLIC_WEB_API_URL to your web app URL so mobile can create users.",
    );
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Your session expired. Sign in again.");
  }

  const response = await fetch(`${webApiUrl}/api/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const payload = (await response.json()) as ApiResponse;

  if (!response.ok) {
    throw new Error(payload.error ?? "Could not create user.");
  }
}

export async function deleteUserFromMobile(userId: string) {
  if (!webApiUrl) {
    throw new Error(
      "Set EXPO_PUBLIC_WEB_API_URL to your web app URL so mobile can delete users.",
    );
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Your session expired. Sign in again.");
  }

  const response = await fetch(`${webApiUrl}/api/users`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ userId }),
  });
  const payload = (await response.json()) as ApiResponse;

  if (!response.ok) {
    throw new Error(payload.error ?? "Could not delete user.");
  }
}
