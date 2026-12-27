import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { pushNotificationsApi } from "../api/endpoints";

export type PushPermissionState =
  | "granted"
  | "denied"
  | "blocked"
  | "unsupported";

function tokenKey(userId: string) {
  return `izivey.expo-push-token.${userId}`;
}

// Clés historiques (ancien nom SeniorCare) : relues une fois pour migrer les appareils existants.
function legacyTokenKey(userId: string) {
  return `seniorcare.expo-push-token.${userId}`;
}

function preferenceKey(userId: string) {
  return `izivey.push-notifications-enabled.${userId}`;
}

function legacyPreferenceKey(userId: string) {
  return `seniorcare.push-notifications-enabled.${userId}`;
}

/** Lit la nouvelle clé puis, une fois, la clé historique, qui est alors migrée. */
async function getItemWithLegacy(key: string, legacyKey: string) {
  const stored = await SecureStore.getItemAsync(key);
  if (stored !== null) return stored;
  const legacy = await SecureStore.getItemAsync(legacyKey).catch(() => null);
  if (legacy === null) return null;
  await SecureStore.setItemAsync(key, legacy).catch(() => undefined);
  await SecureStore.deleteItemAsync(legacyKey).catch(() => undefined);
  return legacy;
}

export async function arePushNotificationsEnabled(userId: string) {
  return (await getItemWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId))) !== "false";
}

export async function setPushNotificationsEnabled(
  userId: string,
  enabled: boolean,
) {
  await SecureStore.setItemAsync(preferenceKey(userId), String(enabled));
  await SecureStore.deleteItemAsync(legacyPreferenceKey(userId)).catch(() => undefined);
  if (enabled) await registerPushToken(userId);
  else await unregisterPushToken(userId);
}

function permissionState(
  permission: Notifications.NotificationPermissionsStatus,
): PushPermissionState {
  if (permission.granted) return "granted";
  return permission.canAskAgain ? "denied" : "blocked";
}

export async function getPushPermissionState(): Promise<PushPermissionState> {
  if (Platform.OS === "web") return "unsupported";
  return permissionState(await Notifications.getPermissionsAsync());
}

/** Centralise la demande de permission et traduit la réponse système en état UI. */
export async function ensurePushPermission(): Promise<PushPermissionState> {
  if (Platform.OS === "web") return "unsupported";

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Izivey",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  return permissionState(permission);
}

export async function registerPushToken(userId: string) {
  if (Platform.OS === "web") return;
  if (!(await arePushNotificationsEnabled(userId))) return;

  // Expo ne peut émettre un jeton distant qu'une fois le projet EAS lié à l'app.
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    console.warn('Notifications push indisponibles : configurez EXPO_PUBLIC_EAS_PROJECT_ID pour ce projet EAS.');
    return;
  }

  // La permission est demandée depuis le réglage Notifications, à un moment expliqué à l'utilisateur.
  if ((await getPushPermissionState()) !== "granted") return;

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  // L'upsert côté API répare aussi une éventuelle perte du registre serveur.
  await pushNotificationsApi.registerToken(token);
  await SecureStore.setItemAsync(tokenKey(userId), token);
  await SecureStore.deleteItemAsync(legacyTokenKey(userId)).catch(() => undefined);
}

export async function unregisterPushToken(userId: string) {
  const key = tokenKey(userId);
  const legacyKey = legacyTokenKey(userId);
  const token = await getItemWithLegacy(key, legacyKey);
  await SecureStore.deleteItemAsync(legacyKey).catch(() => undefined);
  if (!token) return;

  // Le local n'est purgé qu'après succès serveur : en cas d'échec (hors-ligne),
  // le token conservé permet une nouvelle tentative au lieu d'un jeton fantôme
  // qui continuerait de sonner. Les appelants gèrent l'erreur (catch ou message).
  await pushNotificationsApi.unregisterToken(token);
  await SecureStore.deleteItemAsync(key);
}
