import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  CHECKIN_REMINDER_TYPE,
  clearCheckInReminderBadge,
} from "./notificationBadge";

const DEFAULT_REMINDER_TIME = "20:00";
const SCHEDULE_DAYS = 30;
const REMINDER_TYPE = CHECKIN_REMINDER_TYPE;

function preferenceKey(userId: string) {
  return `izivey.checkin-reminder.${userId}`;
}

function timePreferenceKey(userId: string) {
  return `izivey.checkin-reminder-time.${userId}`;
}

// Clés historiques (ancien nom SeniorCare) : relues une fois pour migrer les appareils existants.
function legacyPreferenceKey(userId: string) {
  return `seniorcare.checkin-reminder.${userId}`;
}

function legacyTimePreferenceKey(userId: string) {
  return `seniorcare.checkin-reminder-time.${userId}`;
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

async function deleteWithLegacy(key: string, legacyKey: string) {
  await SecureStore.deleteItemAsync(key);
  await SecureStore.deleteItemAsync(legacyKey).catch(() => undefined);
}

export async function getCheckInReminderTime(userId: string) {
  const storedTime = await getItemWithLegacy(timePreferenceKey(userId), legacyTimePreferenceKey(userId));
  return storedTime && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(storedTime)
    ? storedTime
    : DEFAULT_REMINDER_TIME;
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isReminderForUser(
  notification: Notifications.NotificationRequest,
  userId: string,
) {
  return (
    notification.content.data?.type === REMINDER_TYPE &&
    notification.content.data?.userId === userId
  );
}

async function cancelUserReminders(userId: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((notification) => isReminderForUser(notification, userId))
      .map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier),
      ),
  );
}

/**
 * Planifie seulement les jours sans pointage connu. Le renouvellement à l'ouverture
 * maintient un horizon borné pour respecter les quotas iOS de notifications en attente.
 */
export async function syncCheckInReminders(
  userId: string,
  lastCheckInAt: string | null,
) {
  if (
    Platform.OS === "web" ||
    (await getItemWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId))) !== "enabled"
  )
    return;

  const [hour, minute] = (await getCheckInReminderTime(userId))
    .split(":")
    .map(Number);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existingByDate = new Map<string, string>();
  const duplicateIds: string[] = [];
  for (const notification of scheduled) {
    if (!isReminderForUser(notification, userId)) continue;
    const dateKey = notification.content.data?.dateKey;
    if (typeof dateKey !== "string") {
      duplicateIds.push(notification.identifier);
    } else if (existingByDate.has(dateKey)) {
      duplicateIds.push(notification.identifier);
    } else {
      existingByDate.set(dateKey, notification.identifier);
    }
  }

  const now = new Date();
  const checkedInDateKey = lastCheckInAt
    ? localDateKey(new Date(lastCheckInAt))
    : null;
  const desiredDates = new Map<string, Date>();
  for (let offset = 0; offset < SCHEDULE_DAYS; offset += 1) {
    const reminderAt = new Date(now);
    reminderAt.setDate(now.getDate() + offset);
    reminderAt.setHours(hour, minute, 0, 0);

    const dateKey = localDateKey(reminderAt);
    if (reminderAt <= now || dateKey === checkedInDateKey) continue;
    desiredDates.set(dateKey, reminderAt);
  }

  await Promise.all([
    ...duplicateIds.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id),
    ),
    ...[...existingByDate]
      .filter(([dateKey]) => !desiredDates.has(dateKey))
      .map(([, id]) => Notifications.cancelScheduledNotificationAsync(id)),
  ]);

  await Promise.all(
    [...desiredDates]
      .filter(([dateKey]) => !existingByDate.has(dateKey))
      .map(([dateKey, reminderAt]) =>
        Notifications.scheduleNotificationAsync({
          content: {
            title: "Votre pointage du jour",
            body: "Pensez à indiquer à vos proches que vous allez bien.",
            sound: "default",
            badge: 1,
            data: { type: REMINDER_TYPE, userId, dateKey },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminderAt,
          },
        }),
      ),
  );

  if (checkedInDateKey === localDateKey(now)) {
    await clearCheckInReminderBadge(userId);
  }
}

export async function isCheckInReminderEnabled(userId: string) {
  if (Platform.OS === "web") return false;
  return (await getItemWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId))) === "enabled";
}

export async function saveCheckInReminderTime(
  userId: string,
  time: string,
  lastCheckInAt: string | null,
) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error("Heure de rappel invalide.");
  }

  const previousTime = await getCheckInReminderTime(userId);
  await SecureStore.setItemAsync(timePreferenceKey(userId), time);
  await SecureStore.deleteItemAsync(legacyTimePreferenceKey(userId)).catch(() => undefined);
  if (!(await isCheckInReminderEnabled(userId))) return;

  try {
    await cancelUserReminders(userId);
    await syncCheckInReminders(userId, lastCheckInAt);
  } catch (error) {
    await SecureStore.setItemAsync(timePreferenceKey(userId), previousTime);
    await syncCheckInReminders(userId, lastCheckInAt).catch(() => undefined);
    throw error;
  }
}

/** Renvoie false si les notifications ne sont pas autorisées ou disponibles. */
export async function configureCheckInReminder(
  userId: string,
  enabled: boolean,
  lastCheckInAt: string | null,
) {
  if (Platform.OS === "web") return false;

  if (!enabled) {
    await deleteWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId));
    await cancelUserReminders(userId);
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Izivey",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;

  await SecureStore.setItemAsync(preferenceKey(userId), "enabled");
  await SecureStore.deleteItemAsync(legacyPreferenceKey(userId)).catch(() => undefined);
  try {
    await syncCheckInReminders(userId, lastCheckInAt);
  } catch (error) {
    await deleteWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId));
    await cancelUserReminders(userId);
    throw error;
  }
  return true;
}
