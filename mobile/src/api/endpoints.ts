import { API_URL } from "../config";
import { downloadPrivateFile, request, uploadFile } from "./client";
import type { PlanCatalogEntry } from "../subscription/plans";
import {
  Alert,
  ArchivedAlert,
  AuthResponse,
  CheckIn,
  CheckInStatus,
  CircleMember,
  DirectoryContact,
  DailyItem,
  DailyItemType,
  Medication,
  SeniorMedicationPlan,
  Specialist,
  HealthProfile,
  FamilyPhoto,
  Prescription,
  Role,
  SeniorSummary,
  User,
  VoiceMessage,
  SupportTicket,
} from "../types";

/** Un objet par domaine : facile à retrouver, facile à étendre. */

export const authApi = {
  register: (data: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    role: Role;
    termsAccepted: boolean;
    privacyPolicyAccepted: boolean;
  }) => request<AuthResponse>("POST", "/auth/register", data),
  login: (data: { email: string; password: string }) =>
    request<AuthResponse>("POST", "/auth/login", data),
  logout: () => request<{ loggedOut: boolean }>("POST", "/auth/logout"),
  forgotPassword: (email: string) =>
    request<{ sent: true }>("POST", "/auth/forgot-password", { email }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ reset: boolean }>("POST", "/auth/reset-password", {
      token,
      newPassword,
    }),
};

export const pushNotificationsApi = {
  registerToken: (token: string) =>
    request<{ registered: boolean }>("POST", "/push-tokens/me", { token }),
  unregisterToken: (token: string) =>
    request<{ unregistered: boolean }>("DELETE", "/push-tokens/me", { token }),
  familyPreferences: () => request<{ urgencyEnabled: boolean; helpRequestsEnabled: boolean }>("GET", "/push-tokens/me/family-preferences"),
  updateFamilyPreferences: (preferences: Partial<{ urgencyEnabled: boolean; helpRequestsEnabled: boolean }>) =>
    request<{ urgencyEnabled: boolean; helpRequestsEnabled: boolean }>("PATCH", "/push-tokens/me/family-preferences", preferences),
};

/** Demandes d’assistance privées au compte connecté (senior ou famille). */
export const supportApi = {
  listMine: () => request<SupportTicket[]>("GET", "/support/tickets/me"),
  create: (data: { subject: string; category: SupportTicket["category"]; priority: SupportTicket["priority"]; message: string }) =>
    request<SupportTicket>("POST", "/support/tickets", data),
  getMine: (id: string) => request<SupportTicket>("GET", `/support/tickets/me/${id}`),
  reply: (id: string, body: string) => request<SupportTicket>("POST", `/support/tickets/me/${id}/replies`, { body }),
};

/** Catalogue public des formules : prix et limites affichés sans duplication. */
export const subscriptionApi = {
  listPlans: () => request<PlanCatalogEntry[]>("GET", "/subscription/plans"),
};

/** Profil privé du compte connecté; l'image reste protégée par le JWT. */
export const userApi = {
  me: () => request<User>("GET", "/users/me"),
  updateProfile: (data: { fullName: string; email: string; phone?: string | null }) =>
    request<User>("PUT", "/users/me", data),
  renewInviteCode: () =>
    request<{ inviteCode: string; inviteCodeExpiresAt: string }>("POST", "/users/me/invite-code/renew"),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request<{ changed: boolean }>("POST", "/users/me/password", data),
  uploadProfilePhoto: (file: {
    uri: string;
    name: string;
    type: string;
    blob?: Blob;
  }) => uploadFile<User>("/users/me/photo", file, {}, "photo"),
  removeProfilePhoto: () => request<User>("DELETE", "/users/me/photo"),
  deleteProfile: (currentPassword: string) =>
    request<{ deleted: boolean }>("DELETE", "/users/me", { currentPassword }),
  profilePhotoUrl: (updatedAt?: string | null) => {
    const url = `${API_URL}/users/me/photo`;
    return updatedAt ? `${url}?v=${encodeURIComponent(updatedAt)}` : url;
  },
};

/** Côté SENIOR */
export const checkinsApi = {
  create: (status: CheckInStatus, note?: string) =>
    request<CheckIn>("POST", "/checkins", { status, note }),
  last: () => request<CheckIn | null>("GET", "/checkins/me/last"),
};

export const alertsApi = {
  create: (
    message?: string,
    coordinates?: { latitude: number; longitude: number },
  ) => request<Alert>("POST", "/alerts", { message, ...coordinates }),
  myActive: () => request<Alert | null>("GET", "/alerts/me/active"),
  updatePosition: (id: string, coordinates: { latitude: number; longitude: number }) =>
    request<Alert>("PATCH", `/alerts/${id}/position`, coordinates),
  resolve: (id: string) => request<Alert>("POST", `/alerts/${id}/resolve`),
  handle: (id: string) => request<Alert>("POST", `/alerts/${id}/handle`),
};

export const directoryApi = {
  listContacts: () => request<DirectoryContact[]>("GET", "/links/me/contacts"),
  createContact: (data: { fullName: string; phone: string; email?: string }) =>
    request<DirectoryContact>("POST", "/links/me/contacts", data),
  updateContact: (
    id: string,
    data: { fullName: string; phone: string; email: string | null },
  ) => request<DirectoryContact>("PATCH", `/links/me/contacts/${id}`, data),
  deleteContact: (id: string) =>
    request<{ deleted: boolean }>("DELETE", `/links/me/contacts/${id}`),
};

export type HelpRequestCategory = 'GROCERIES' | 'TRANSPORT' | 'HOUSEKEEPING' | 'PHARMACY' | 'APPOINTMENT' | 'COMPANIONSHIP' | 'OTHER';
export interface HelpRequest { id: string; seniorId: string; familyId: string; category: HelpRequestCategory; title: string; message: string | null; status: 'PENDING' | 'ACCEPTED' | 'DECLINED'; scheduledAt: string | null; createdAt: string; seniorName: string; }
export const helpRequestsApi = {
  familyMembers: () => request<{ id: string; fullName: string }[]>('GET', '/links/me/family-members'),
  create: (familyId: string, category: HelpRequestCategory, message?: string) => request<HelpRequest>('POST', '/senior/help-requests', { familyId, category, message }),
  listForFamily: () => request<HelpRequest[]>('GET', '/family/help-requests'),
  resolve: (id: string, action: 'ACCEPT' | 'DECLINE', scheduledAt?: string) => request<HelpRequest>('PATCH', `/family/help-requests/${id}`, { action, scheduledAt }),
};

export const voiceMessagesApi = {
  upload: (
    file: { uri: string; name: string; type: string },
    durationSeconds: number,
  ) =>
    uploadFile<VoiceMessage>("/voice-messages", file, {
      durationSeconds: String(durationSeconds),
    }),
  listForFamily: (seniorId: string) =>
    request<VoiceMessage[]>(
      "GET",
      `/family/seniors/${seniorId}/voice-messages`,
    ),
  deleteForFamily: (seniorId: string, messageId: string) =>
    request<void>(
      "DELETE",
      `/family/seniors/${seniorId}/voice-messages/${messageId}`,
    ),
};

export const familyPhotosApi = {
  upload: (
    seniorId: string,
    file: { uri: string; name: string; type: string; blob?: Blob },
    fields: Record<string, string>,
  ) =>
    uploadFile<FamilyPhoto>(
      `/family/seniors/${seniorId}/photos`,
      file,
      fields,
      "photo",
    ),
  listForFamily: (seniorId: string) =>
    request<FamilyPhoto[]>("GET", `/family/seniors/${seniorId}/photos`),
  deleteForFamily: (seniorId: string, photoIds: string[]) =>
    request<{ deletedPhotoIds: string[] }>(
      "DELETE",
      `/family/seniors/${seniorId}/photos`,
      { photoIds },
    ),
  listMine: () => request<FamilyPhoto[]>("GET", "/photos/me"),
  imageUrl: (photoId: string) => `${API_URL}/photos/${photoId}/image`,
  like: (photoId: string) =>
    request<FamilyPhoto>("PUT", `/photos/${photoId}/like`),
  unlike: (photoId: string) =>
    request<FamilyPhoto>("DELETE", `/photos/${photoId}/like`),
};

/** Ordonnances privées accessibles uniquement aux proches liés et au senior concerné. */
export const prescriptionsApi = {
  upload: (seniorId: string, file: { uri: string; name: string; type: string; blob?: Blob }, title: string, renewalDate?: string | null) =>
    uploadFile<Prescription>(`/family/seniors/${seniorId}/prescriptions`, file, renewalDate ? { title, renewalDate } : { title }, "document"),
  list: (seniorId: string) => request<Prescription[]>("GET", `/family/seniors/${seniorId}/prescriptions`),
  delete: (seniorId: string, id: string) => request<{ deletedIds: string[] }>("DELETE", `/family/seniors/${seniorId}/prescriptions/${id}`),
  download: (seniorId: string, id: string) => downloadPrivateFile(`/family/seniors/${seniorId}/prescriptions/${id}/file`),
};

/** Traitements saisis par la famille pour un senior lié. */
export const medicationsApi = {
  list: (seniorId: string) => request<Medication[]>("GET", `/family/seniors/${seniorId}/medications`),
  create: (seniorId: string, data: { name: string; dosage: string; times: string[]; instructions?: string }) =>
    request<Medication>("POST", `/family/seniors/${seniorId}/medications`, data),
  update: (seniorId: string, id: string, data: { name: string; dosage: string; times: string[]; instructions?: string }) =>
    request<Medication>("PATCH", `/family/seniors/${seniorId}/medications/${id}`, data),
  delete: (seniorId: string, id: string) =>
    request<{ deleted: boolean }>("DELETE", `/family/seniors/${seniorId}/medications/${id}`),
};

/** Répertoire des spécialistes, privé au senior et aux proches qui lui sont liés. */
export const specialistsApi = {
  list: (seniorId: string) => request<Specialist[]>("GET", `/family/seniors/${seniorId}/specialists`),
  create: (seniorId: string, data: SpecialistInput) => request<Specialist>("POST", `/family/seniors/${seniorId}/specialists`, data),
  update: (seniorId: string, id: string, data: SpecialistInput) => request<Specialist>("PATCH", `/family/seniors/${seniorId}/specialists/${id}`, data),
  delete: (seniorId: string, id: string) => request<{ deleted: boolean }>("DELETE", `/family/seniors/${seniorId}/specialists/${id}`),
};

export interface SpecialistInput {
  fullName: string;
  specialty: string;
  phone?: string;
  email?: string;
  address?: string;
  clinicName?: string;
  notes?: string;
}

/** Payload partagé par la famille et le senior pour créer ou modifier un événement. */
export interface DailyItemInput {
  type: DailyItemType;
  title: string;
  description?: string | null;
  scheduledAt: string;
  endsAt?: string | null;
  location?: string | null;
  companionName?: string | null;
  specialistName?: string | null;
}

/** Limite la réponse aux cases du calendrier affichées à l'écran. */
function calendarRangeQuery(from: Date, to: Date) {
  return `?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
}

export const seniorCalendarApi = {
  list: (from: Date, to: Date) => request<DailyItem[]>("GET", `/senior/daily-items${calendarRangeQuery(from, to)}`),
  create: (data: DailyItemInput) => request<DailyItem>("POST", "/senior/daily-items", data),
  update: (id: string, data: Partial<DailyItemInput> & { completed?: boolean }) => request<DailyItem>("PATCH", `/senior/daily-items/${id}`, data),
  delete: (id: string) => request<{ deleted: boolean }>("DELETE", `/senior/daily-items/${id}`),
};

/** Planning de médicaments du senior et confirmations quotidiennes. */
export const seniorMedicationsApi = {
  list: (date: string, through?: string) => request<SeniorMedicationPlan>("GET", `/senior/medications?date=${encodeURIComponent(date)}${through ? `&through=${encodeURIComponent(through)}` : ''}`),
  markTaken: (medicationId: string, date: string, time: string) =>
    request<{ taken: boolean }>("POST", `/senior/medications/${medicationId}/taken`, { date, time }),
};

/** Fiche santé modifiable par un proche qui suit le senior. */
export const healthProfileApi = {
  get: (seniorId: string) => request<HealthProfile>("GET", `/family/seniors/${seniorId}/health-profile`),
  save: (seniorId: string, data: Omit<HealthProfile, "id" | "seniorId" | "updatedBy" | "updatedAt">) =>
    request<HealthProfile>("PUT", `/family/seniors/${seniorId}/health-profile`, data),
};

/** Côté FAMILLE */
export const familyApi = {
  listSeniors: () => request<SeniorSummary[]>("GET", "/family/seniors"),
  circleMembers: (seniorId: string) =>
    request<CircleMember[]>("GET", `/family/seniors/${seniorId}/members`),
  circleInvitation: (seniorId: string) =>
    request<{ inviteCode: string; inviteCodeExpiresAt: string }>("GET", `/family/seniors/${seniorId}/invitation`),
  seniorPhotoUrl: (seniorId: string, updatedAt?: string | null) => {
    const url = `${API_URL}/family/seniors/${seniorId}/photo`;
    return updatedAt ? `${url}?v=${encodeURIComponent(updatedAt)}` : url;
  },
  archivedAlerts: () =>
    request<ArchivedAlert[]>("GET", "/family/alerts/archive"),
  deleteArchivedAlert: (seniorId: string, alertId: string) =>
    request<{ deleted: boolean }>(
      "DELETE",
      `/family/seniors/${seniorId}/alerts/${alertId}`,
    ),
  linkSenior: (inviteCode: string) =>
    request<{ id: string; fullName: string }>("POST", "/family/seniors", {
      inviteCode,
    }),
  removeFamilyMember: (familyId: string) =>
    request<{ unlinked: boolean }>("DELETE", `/family/me/members/${familyId}`),
  checkins: (seniorId: string, offset = 0, limit = 50) =>
    request<CheckIn[]>("GET", `/family/seniors/${seniorId}/checkins?offset=${offset}&limit=${limit}`),
  deleteCheckIn: (seniorId: string, checkInId: string) =>
    request<void>(
      "DELETE",
      `/family/seniors/${seniorId}/checkins/${checkInId}`,
    ),
  deleteCheckIns: (seniorId: string, checkInIds: string[]) =>
    request<{ deletedCount: number }>(
      "DELETE",
      `/family/seniors/${seniorId}/checkins`,
      { ids: checkInIds },
    ),
  alerts: (seniorId: string) =>
    request<Alert[]>("GET", `/family/seniors/${seniorId}/alerts`),
  dailyItems: (seniorId: string, from: Date, to: Date) =>
    request<DailyItem[]>("GET", `/family/seniors/${seniorId}/daily-items${calendarRangeQuery(from, to)}`),
  createCalendarItem: (seniorId: string, data: DailyItemInput) =>
    request<DailyItem>("POST", `/family/seniors/${seniorId}/daily-items`, data),
  updateCalendarItem: (seniorId: string, itemId: string, data: Partial<DailyItemInput> & { completed?: boolean }) =>
    request<DailyItem>("PATCH", `/family/seniors/${seniorId}/daily-items/${itemId}`, data),
  deleteCalendarItem: (seniorId: string, itemId: string) =>
    request<{ deleted: boolean }>("DELETE", `/family/seniors/${seniorId}/daily-items/${itemId}`),
};
