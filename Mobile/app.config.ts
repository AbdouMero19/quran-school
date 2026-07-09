import type { ExpoConfig } from "expo/config";

const projectRef = "vqezljfhqlxekyzfqtyo";
const rawSupabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  `https://${projectRef}.supabase.co`;
const supabaseUrl = rawSupabaseUrl
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/$/, "");
const webApiUrl = (process.env.EXPO_PUBLIC_WEB_API_URL ?? "").replace(/\/$/, "");

const config: ExpoConfig = {
  name: "Quran School",
  slug: "quran-school",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  newArchEnabled: true,
  splash: {
    image: "./assets/splash-icon.png",
    resizeMode: "contain",
    backgroundColor: "#f6f1e6",
  },
  ios: {
    supportsTablet: true,
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#f6f1e6",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    projectRef,
    supabaseUrl,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
    webApiUrl,
  },
};

export default config;
