import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { createClient } from "@supabase/supabase-js";

type ExpoExtra = {
  projectRef?: string;
  supabaseAnonKey?: string;
  supabaseUrl?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;
const normalizeSupabaseUrl = (url: string) =>
  url.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");

export const projectRef = extra.projectRef ?? "";
export const supabaseUrl = extra.supabaseUrl
  ? normalizeSupabaseUrl(extra.supabaseUrl)
  : "";
export const supabaseAnonKey = extra.supabaseAnonKey ?? "";
export const hasSupabaseCredentials = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || "https://example.supabase.co",
  supabaseAnonKey || "missing-anon-key",
  {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: false,
      persistSession: true,
      storage: AsyncStorage,
    },
  },
);
