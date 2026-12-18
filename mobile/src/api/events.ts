/** Noms des évènements temps réel (identiques à ceux du backend : realtime.events.ts). */
export const RealtimeEvents = {
  CHECKIN_CREATED: "checkin:created",
  CHECKIN_DELETED: "checkin:deleted",
  ALERT_CREATED: "alert:created",
  ALERT_RESOLVED: "alert:resolved",
  ALERT_UPDATED: "alert:updated",
  ALERT_DELETED: "alert:deleted",
  VOICE_MESSAGE_CREATED: "voice-message:created",
  VOICE_MESSAGE_DELETED: "voice-message:deleted",
  PHOTO_CREATED: "photo:created",
  PHOTO_REACTION_UPDATED: "photo:reaction-updated",
  PHOTO_DELETED: "photo:deleted",
  DAILY_ITEM_UPDATED: "daily-item:updated",
  HELP_REQUEST_UPDATED: "help-request:updated",
} as const;
