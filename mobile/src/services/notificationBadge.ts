import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const CHECKIN_REMINDER_TYPE = "checkin-reminder";
export const FAMILY_PHOTO_TYPE = "family-photo";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

function unreadPhotoKey(userId: string) {
  return `seniorcare.unread-family-photos.${userId}`;
}

async function updateAppBadge(userId: string) {
  if (Platform.OS === "web") return;
  const [unreadPhotos, delivered] = await Promise.all([
    SecureStore.getItemAsync(unreadPhotoKey(userId)),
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
    (await SecureStore.getItemAsync(unreadPhotoKey(userId))) === "true";
  await updateAppBadge(userId);
  return unread;
}

export async function clearFamilyPhotoUnread(userId: string) {
  if (Platform.OS === "web") return;
  await SecureStore.deleteItemAsync(unreadPhotoKey(userId));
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
