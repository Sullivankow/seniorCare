import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { pushNotificationsApi } from "../api/endpoints";

function tokenKey(userId: string) {
  return `seniorcare.expo-push-token.${userId}`;
}

export async function registerPushToken(userId: string) {
  if (Platform.OS === "web") return;

  // Expo ne peut émettre un jeton distant qu'une fois le projet EAS lié à l'app.
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "SeniorCare",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted)
    permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  // L'upsert côté API répare aussi une éventuelle perte du registre serveur.
  await pushNotificationsApi.registerToken(token);
  await SecureStore.setItemAsync(tokenKey(userId), token);
}

export async function unregisterPushToken(userId: string) {
  const key = tokenKey(userId);
  const token = await SecureStore.getItemAsync(key);
  if (!token) return;

  try {
    await pushNotificationsApi.unregisterToken(token);
  } finally {
    await SecureStore.deleteItemAsync(key);
  }
}
