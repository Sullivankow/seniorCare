import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const CHECKIN_REMINDER_TYPE = "checkin-reminder";
export const FAMILY_PHOTO_TYPE = "family-photo";

// Le gestionnaire global vit dans app/_layout.tsx : un seul endroit, pas d'écrasement à l'import.

function unreadPhotoKey(userId: string) {
  return `izivey.unread-family-photos.${userId}`;
}

// Clé historique (ancien nom SeniorCare) : relue une fois pour migrer les appareils existants.
function legacyUnreadPhotoKey(userId: string) {
  return `seniorcare.unread-family-photos.${userId}`;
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

async function updateAppBadge(userId: string) {
  if (Platform.OS === "web") return;
  const [unreadPhotos, delivered] = await Promise.all([
    getItemWithLegacy(unreadPhotoKey(userId), legacyUnreadPhotoKey(userId)),
    Notifications.getPresentedNotificationsAsync(),
  ]);
  const hasReminder = delivered.some(
    (notification) =>
      notification.request.content.data?.type === CHECKIN_REMINDER_TYPE &&
      notification.request.content.data?.userId === userId,
  );
  await Notifications.setBadgeCountAsync(
    unreadPhotos === "true" || hasReminder ? 1 : 0,
  );
}

export async function markFamilyPhotosUnread(userId: string) {
  if (Platform.OS === "web") return;
  await SecureStore.setItemAsync(unreadPhotoKey(userId), "true");
  await SecureStore.deleteItemAsync(legacyUnreadPhotoKey(userId)).catch(() => undefined);
  await Notifications.setBadgeCountAsync(1);
}

/** Reconcile le badge après un retour au premier plan, y compris les pushes reçues hors ligne. */
export async function refreshFamilyPhotoUnread(userId: string) {
  if (Platform.OS === "web") return false;
  const delivered = await Notifications.getPresentedNotificationsAsync();
  const hasDeliveredPhoto = delivered.some(
    (notification) =>
      notification.request.content.data?.type === FAMILY_PHOTO_TYPE &&
      notification.request.content.data?.userId === userId,
  );
  if (hasDeliveredPhoto) await markFamilyPhotosUnread(userId);
  const unread =
    (await getItemWithLegacy(unreadPhotoKey(userId), legacyUnreadPhotoKey(userId))) === "true";
  await updateAppBadge(userId);
  return unread;
}

export async function clearFamilyPhotoUnread(userId: string) {
  if (Platform.OS === "web") return;
  await SecureStore.deleteItemAsync(unreadPhotoKey(userId));
  await SecureStore.deleteItemAsync(legacyUnreadPhotoKey(userId)).catch(() => undefined);
  const delivered = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    delivered
      .filter(
        (notification) =>
          notification.request.content.data?.type === FAMILY_PHOTO_TYPE &&
          notification.request.content.data?.userId === userId,
      )
      .map((notification) =>
        Notifications.dismissNotificationAsync(notification.request.identifier),
      ),
  );
  await updateAppBadge(userId);
}

export async function clearAllLocalNotifications() {
  if (Platform.OS === "web") return;
  // Déconnexion ou suppression de compte : rien ne doit sonner après, et le
  // centre de notifications ne doit pas exposer les alertes du compte précédent.
  const [scheduled, delivered] = await Promise.all([
    Notifications.getAllScheduledNotificationsAsync(),
    Notifications.getPresentedNotificationsAsync(),
  ]);
  await Promise.all([
    ...scheduled.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    ...delivered.map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier)),
  ]);
  await Notifications.setBadgeCountAsync(0);
}

export async function clearCheckInReminderBadge(userId: string) {
  if (Platform.OS === "web") return;
  const delivered = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    delivered
      .filter(
        (notification) =>
          notification.request.content.data?.type === CHECKIN_REMINDER_TYPE &&
          notification.request.content.data?.userId === userId,
      )
      .map((notification) =>
        Notifications.dismissNotificationAsync(notification.request.identifier),
      ),
  );
  await updateAppBadge(userId);
}
