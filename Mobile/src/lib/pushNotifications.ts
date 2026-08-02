import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { supabase } from "./supabase";

const PUSH_TOKEN_STORAGE_KEY = "school.expoPushToken";
export const notificationChannelId = "school-updates";

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (error) {
  console.warn("Notification handling is unavailable in this build.", error);
}

export async function registerForPushNotifications() {
  if (Platform.OS === "web") {
    return null;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(notificationChannelId, {
      importance: Notifications.AndroidImportance.HIGH,
      name: "\u062a\u062d\u062f\u064a\u062b\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0633\u0629",
      sound: "default",
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const existingPermissions = await Notifications.getPermissionsAsync();
  const permissions =
    existingPermissions.status === "granted"
      ? existingPermissions
      : await Notifications.requestPermissionsAsync();

  if (permissions.status !== "granted") {
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error("The EAS project ID is missing from the app configuration.");
  }

  const expoPushToken = (
    await Notifications.getExpoPushTokenAsync({ projectId })
  ).data;
  const { error } = await supabase.rpc("register_push_token", {
    target_device_name: Constants.deviceName ?? null,
    target_expo_push_token: expoPushToken,
    target_platform: Platform.OS,
  });

  if (error) {
    throw error;
  }

  await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, expoPushToken);
  return expoPushToken;
}

export async function unregisterCurrentPushToken() {
  const expoPushToken = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);

  if (!expoPushToken) {
    return;
  }

  const { error } = await supabase.rpc("unregister_push_token", {
    target_expo_push_token: expoPushToken,
  });

  if (error) {
    throw error;
  }

  await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
}
