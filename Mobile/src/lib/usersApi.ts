import type { UserRole } from "../types";
import {
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "./supabase";

type CreateUserInput = {
  fullName: string;
  password: string;
  phoneNumber: string;
  roles: UserRole[];
  studentId?: string;
};

type UpdateUserInput = {
  fullName: string;
  isActive?: boolean;
  password?: string;
  phoneNumber: string;
  roles?: UserRole[];
  studentId?: string | null;
  userId: string;
};

type ApiResponse = {
  code?: string;
  error?: string;
  id?: string;
  message?: string;
};

async function requestUserManagement(
  method: "POST" | "PATCH" | "DELETE",
  body: CreateUserInput | UpdateUserInput | { userId: string },
) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Your session expired. Sign in again.");
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/manage-users`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
    },
    body: JSON.stringify(body),
  });
  const responseText = await response.text();
  let payload: ApiResponse = {};

  try {
    payload = responseText ? (JSON.parse(responseText) as ApiResponse) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const unavailableMessage =
      response.status === 404
        ? "The Supabase user-management function is not deployed."
        : "";
    throw new Error(
      payload.error ||
        payload.message ||
        unavailableMessage ||
        responseText ||
        `Could not manage this user (HTTP ${response.status}).`,
    );
  }

  return payload;
}

export async function createUserFromMobile(input: CreateUserInput) {
  return requestUserManagement("POST", input);
}

export async function deleteUserFromMobile(userId: string) {
  await requestUserManagement("DELETE", { userId });
}

export async function updateUserFromMobile(input: UpdateUserInput) {
  await requestUserManagement("PATCH", input);
}
