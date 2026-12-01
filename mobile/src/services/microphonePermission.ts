import { Linking } from "react-native";
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from "expo-audio";

export type MicrophonePermissionState =
  | "unknown"
  | "granted"
  | "denied"
  | "blocked";

/**
 * Vérifie puis demande l'autorisation du microphone sans dupliquer la logique
 * dans les écrans vocales. `blocked` signifie qu'il faut passer par les réglages.
 */
export async function refreshMicrophonePermission(): Promise<MicrophonePermissionState> {
  const permission = await getRecordingPermissionsAsync();
  if (permission.granted) return "granted";
  return permission.canAskAgain ? "denied" : "blocked";
}

export async function ensureMicrophonePermission(): Promise<MicrophonePermissionState> {
  const current = await refreshMicrophonePermission();
  if (current === "granted") return current;

  // Une demande explicite reste déclenchée par l'action de l'utilisateur.
  const permission = await requestRecordingPermissionsAsync();
  if (permission.granted) return "granted";
  return permission.canAskAgain ? "denied" : "blocked";
}

export function openMicrophoneSettings() {
  return Linking.openSettings();
}
