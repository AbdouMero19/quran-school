import type { ExpoConfig } from "expo/config";

const projectRef = "vqezljfhqlxekyzfqtyo";
const rawSupabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  `https://${projectRef}.supabase.co`;
const supabaseUrl = rawSupabaseUrl
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/$/, "");
const schoolName = "مدرسة الفضيل الورثيلاني";
const easProjectId = "d9a7396b-4295-450c-81a4-731ad9dde309";


const config: ExpoConfig = {
  name: schoolName,
  slug: "quran-school",
  owner: "mero123",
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
    package: "com.alfodilwarthilani.school",
    googleServicesFile: "./google-services.json",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#ffffff",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-font",
    "@react-native-community/datetimepicker",
    [
      "expo-notifications",
      {
        color: "#168f7d",
        defaultChannel: "school-updates",
      },
    ],
  ],
  extra: {
    eas: {
      projectId: easProjectId,
    },
    projectRef,
    supabaseUrl,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
  },
};

export default config;
