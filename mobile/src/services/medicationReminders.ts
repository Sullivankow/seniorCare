import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { seniorMedicationsApi } from '../api/endpoints';

const REMINDER_TYPE = 'medication-reminder';
const SCHEDULE_DAYS = 7;
const PREFERENCE_KEY_PREFIX = 'izivey.medication-reminders';
// Préfixe historique (ancien nom SeniorCare) : relu une fois pour migrer les appareils existants.
const LEGACY_PREFERENCE_KEY_PREFIX = 'seniorcare.medication-reminders';
let syncInFlight: { userId: string; promise: Promise<void> } | null = null;

function preferenceKey(userId: string) {
  return `${PREFERENCE_KEY_PREFIX}.${userId}`;
}

function legacyPreferenceKey(userId: string) {
  return `${LEGACY_PREFERENCE_KEY_PREFIX}.${userId}`;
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

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Programme un horizon court et réconciliable afin de respecter les limites iOS. */
async function reconcileMedicationReminders(userId: string) {
  if (Platform.OS === 'web') return;
  if ((await getItemWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId))) !== 'enabled') return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  const now = new Date();
  const end = new Date(now);
  end.setDate(now.getDate() + SCHEDULE_DAYS - 1);
  const plan = await seniorMedicationsApi.list(dateKey(now), dateKey(end));
  const desired = new Map<string, { medicationId: string; medicationName: string; dosage: string; instructions: string | null; date: string; time: string }>();
  const taken = new Set(plan.taken.map((item) => `${item.medicationId}:${item.scheduledDate}:${item.scheduledTime}`));
  for (let offset = 0; offset < SCHEDULE_DAYS; offset += 1) {
    const date = new Date(now);
    date.setDate(now.getDate() + offset);
    const key = dateKey(date);
    for (const medication of plan.medications) {
      for (const time of medication.times) {
        const [hour, minute] = time.split(':').map(Number);
        const at = new Date(date);
        at.setHours(hour, minute, 0, 0);
        if (at <= now || taken.has(`${medication.id}:${key}:${time}`)) continue;
        desired.set(`${medication.id}:${key}:${time}`, {
          medicationId: medication.id,
          medicationName: medication.name, dosage: medication.dosage,
          instructions: medication.instructions, date: key, time,
        });
      }
    }
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = new Map<string, string>();
  await Promise.all(scheduled.filter((item) => item.content.data?.type === REMINDER_TYPE).map(async (item) => {
    const data = item.content.data;
    const key = `${String(data?.medicationId)}:${String(data?.date)}:${String(data?.time)}`;
    if (!desired.has(key) || existing.has(key)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    } else existing.set(key, item.identifier);
  }));

  await Promise.all([...desired].filter(([key]) => !existing.has(key)).map(([, reminder]) => {
    const at = new Date(`${reminder.date}T${reminder.time}:00`);
    return Notifications.scheduleNotificationAsync({
      content: {
        title: `C’est l’heure de ${reminder.medicationName}`,
        body: [reminder.dosage, reminder.instructions].filter(Boolean).join(' · '),
        sound: 'default', data: { type: REMINDER_TYPE, medicationId: reminder.medicationId, date: reminder.date, time: reminder.time },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  }));
}

/** Évite deux réconciliations simultanées au démarrage et au retour au premier plan. */
export function syncMedicationReminders(userId: string) {
  if (!syncInFlight || syncInFlight.userId !== userId) {
    const promise = reconcileMedicationReminders(userId).finally(() => { syncInFlight = null; });
    syncInFlight = { userId, promise };
  }
  return syncInFlight.promise;
}

/** L'accord système et le réglage explicite du senior sont tous deux requis. */
export async function configureMedicationReminders(userId: string, enabled: boolean) {
  if (Platform.OS === 'web') return false;
  if (!enabled) {
    await SecureStore.deleteItemAsync(preferenceKey(userId));
    await SecureStore.deleteItemAsync(legacyPreferenceKey(userId)).catch(() => undefined);
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(scheduled.filter((item) => item.content.data?.type === REMINDER_TYPE)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    return false;
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;
  await SecureStore.setItemAsync(preferenceKey(userId), 'enabled');
  await SecureStore.deleteItemAsync(legacyPreferenceKey(userId)).catch(() => undefined);
  await syncMedicationReminders(userId);
  return true;
}

export async function areMedicationRemindersEnabled(userId: string) {
  return Platform.OS !== 'web' && (await getItemWithLegacy(preferenceKey(userId), legacyPreferenceKey(userId))) === 'enabled';
}
