import type { AdminUser, AdminUserPage, DashboardData, MonitoringEvent, SystemHealth, UserRole } from "../types";

const configuredBaseUrl = import.meta.env.VITE_API_URL as string | undefined;
if (!configuredBaseUrl && import.meta.env.PROD) {
  throw new Error("Configuration manquante : VITE_API_URL doit pointer vers l'API en production.");
}
const baseUrl = (configuredBaseUrl ?? "http://localhost:3000/api").replace(/\/$/, "");

/** Page size shared with the audit table: keep both sides in sync. */
export const AUDIT_PAGE_LIMIT = 100;
let accessToken: string | null = null;
let adminName = "Administrateur";
let unauthorizedHandler: (() => void) | null = null;
/** Appelé sur 401/403 d'un appel authentifié : l'App déconnecte et explique. */
export const setUnauthorizedHandler = (handler: (() => void) | null) => { unauthorizedHandler = handler; };
const sessionTokenKey = "izivey.admin.access-token";
const sessionNameKey = "izivey.admin.name";
// Clés historiques (ancien nom SeniorCare) : relues une fois pour garder la session d'un onglet ouvert.
const legacySessionTokenKey = "seniorcare.admin.access-token";
const legacySessionNameKey = "seniorcare.admin.name";

export interface AdminSettings {
  notificationsEnabled: boolean;
  securityAlertsEnabled: boolean;
  maintenanceMode: boolean;
  appVersion: string;
  maintenanceMessage: string;
  /** Monétisation : éteint = lancement gratuit pour tous, allumé = formules appliquées. */
  paidModeEnabled: boolean;
}

/** Session de console suivie côté API : une ligne par jeton admin émis. */
export interface AdminSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  ip: string | null;
  userAgent: string | null;
  current: boolean;
}

function saveSession(token: string, name: string) {
  accessToken = token;
  adminName = name;
  try {
    window.sessionStorage.setItem(sessionTokenKey, token);
    window.sessionStorage.setItem(sessionNameKey, name);
    window.sessionStorage.removeItem(legacySessionTokenKey);
    window.sessionStorage.removeItem(legacySessionNameKey);
  } catch {
    // Keep this login available in memory when the browser blocks session storage.
  }
}

function readTokenExpiration(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const decoded = JSON.parse(window.atob(padded)) as { exp?: unknown };
    return typeof decoded.exp === "number" ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfterSeconds: number | null) {
    super(message);
    this.name = "AdminApiError";
  }
}

interface ApiAdminUser {
  id: string; name: string; fullName?: string; email: string; phone: string | null;
  role: "SENIOR" | "FAMILY" | "Senior" | "Famille"; isActive: boolean; createdAt: string;
  profilePhotoUpdatedAt?: string | null; termsAcceptedAt?: string | null; termsVersion?: string | null;
  privacyPolicyAcceptedAt?: string | null; privacyPolicyVersion?: string | null; inviteCodeExpiresAt?: string | null;
  lastCheckinAt?: string | null; linkedUsers: string[];
  isBetaTester?: boolean; subscriptionStatus?: "NONE" | "ACTIVE" | "EXPIRED" | "CANCELED";
  subscriptionPlan?: "FAMILLE" | "FAMILLE_PLUS";
  effectivePlan?: "ESSENTIEL" | "FAMILLE" | "FAMILLE_PLUS";
  betaAccessExpiresAt?: string | null; premiumAccess?: boolean;
  storageUsedBytes?: number | null; storageQuotaBytes?: number;
}

/** Seuil d'inactivité au-delà duquel un senior est signalé « Sans nouvelles ». */
const NO_NEWS_AFTER_HOURS = 48;

function mapAdminUser(user: ApiAdminUser): AdminUser {
  const role = user.role === "SENIOR" || user.role === "Senior" ? "Senior" : "Famille";
  const last = user.lastCheckinAt ? new Date(user.lastCheckinAt) : null;
  const noNews = role === "Senior" && (!last || Date.now() - last.getTime() > NO_NEWS_AFTER_HOURS * 60 * 60 * 1000);
  return {
    id: user.id, name: user.name ?? user.fullName ?? "Compte sans nom", email: user.email, phone: user.phone,
    role, isActive: user.isActive, status: !user.isActive ? "Désactivé" : noNews ? "Sans nouvelles" : "Actif",
    lastActivity: user.lastCheckinAt ?? user.createdAt, checkin: user.lastCheckinAt ?? "—",
    linkedUsers: user.linkedUsers ?? [], createdAt: user.createdAt,
    profilePhotoUpdatedAt: user.profilePhotoUpdatedAt, termsAcceptedAt: user.termsAcceptedAt,
    termsVersion: user.termsVersion, privacyPolicyAcceptedAt: user.privacyPolicyAcceptedAt,
    privacyPolicyVersion: user.privacyPolicyVersion, inviteCodeExpiresAt: user.inviteCodeExpiresAt,
    isBetaTester: user.isBetaTester ?? false, betaAccessExpiresAt: user.betaAccessExpiresAt,
    subscriptionStatus: user.subscriptionStatus ?? "NONE", premiumAccess: user.premiumAccess ?? false,
    subscriptionPlan: user.subscriptionPlan ?? "FAMILLE", effectivePlan: user.effectivePlan ?? "ESSENTIEL",
    storageUsedBytes: user.storageUsedBytes ?? null, storageQuotaBytes: user.storageQuotaBytes ?? 0,
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    // Login holds no token, so only authenticated calls reach the App-wide logout.
    if ((response.status === 401 || response.status === 403) && accessToken) unauthorizedHandler?.();
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    const retryHeader = response.headers.get("Retry-After");
    const retryAfterSeconds = retryHeader && Number.isFinite(Number(retryHeader))
      ? Math.max(0, Number(retryHeader))
      : null;
    throw new AdminApiError(message || `Erreur API (${response.status})`, response.status, retryAfterSeconds);
  }
  return response.json() as Promise<T>;
}

export const adminApi = {
  async login(email: string, password: string): Promise<void> {
    const result = await request<{ accessToken: string; user: { fullName: string } }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    saveSession(result.accessToken, result.user.fullName);
  },
  async register(fullName: string, email: string, password: string, registrationKey: string): Promise<void> {
    const result = await request<{ accessToken: string; user: { fullName: string } }>("/admin/auth/register", {
      method: "POST",
      headers: { "x-admin-registration-key": registrationKey },
      body: JSON.stringify({ fullName, email, password }),
    });
    saveSession(result.accessToken, result.user.fullName);
  },
  restoreSession(): boolean {
    try {
      const token = window.sessionStorage.getItem(sessionTokenKey)
        ?? window.sessionStorage.getItem(legacySessionTokenKey);
      const name = window.sessionStorage.getItem(sessionNameKey)
        ?? window.sessionStorage.getItem(legacySessionNameKey);
      const expiresAt = token ? readTokenExpiration(token) : null;
      if (!token || !name || !expiresAt || expiresAt <= Date.now()) {
        this.logout();
        return false;
      }
      accessToken = token;
      adminName = name;
      return true;
    } catch {
      return false;
    }
  },
  getAdminName(): string { return adminName; },
  async getDashboard(): Promise<DashboardData> {
    return request<DashboardData>("/admin/dashboard");
  },
  async searchAudit(search = "", page = 1): Promise<{ items: DashboardData["audit"]; total: number }> {
    const query = new URLSearchParams({ search, page: String(page), limit: String(AUDIT_PAGE_LIMIT) });
    return request(`/admin/audit?${query}`);
  },
  async getUsers(filters: { page: number; search: string; role: string; status: string }): Promise<AdminUserPage> {
    const query = new URLSearchParams({ page: String(filters.page), limit: "20" });
    if (filters.search.trim()) query.set("search", filters.search.trim());
    if (filters.role !== "ALL") query.set("role", filters.role);
    if (filters.status !== "ALL") query.set("status", filters.status);
    const result = await request<{ items: ApiAdminUser[]; total: number; page: number; limit: number; totalPages: number }>(`/admin/users?${query}`);
    return { ...result, items: result.items.map(mapAdminUser) };
  },
  async getUser(id: string): Promise<AdminUser> {
    return mapAdminUser(await request<ApiAdminUser>(`/admin/users/${encodeURIComponent(id)}`));
  },
  updateUser(id: string, data: { fullName: string; email: string; phone: string | null }) {
    return request(`/admin/users/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(data) });
  },
  setUserActive(id: string, isActive: boolean) {
    return request(`/admin/users/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ isActive }) });
  },
  setUserRole(id: string, role: UserRole) {
    return request(`/admin/users/${encodeURIComponent(id)}/role`, { method: "PATCH", body: JSON.stringify({ role: role === "Senior" ? "SENIOR" : "FAMILY" }) });
  },
  setBetaAccess(id: string, enabled: boolean) {
    return request<ApiAdminUser>(`/admin/users/${encodeURIComponent(id)}/beta-access`, {
      method: "PATCH", body: JSON.stringify({ enabled }),
    }).then(mapAdminUser);
  },
  setSubscription(id: string, status: "NONE" | "ACTIVE" | "EXPIRED" | "CANCELED", plan: "FAMILLE" | "FAMILLE_PLUS") {
    return request<ApiAdminUser>(`/admin/users/${encodeURIComponent(id)}/subscription`, {
      method: "PATCH", body: JSON.stringify({ status, plan }),
    }).then(mapAdminUser);
  },
  deleteUser(id: string) {
    return request(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  async getSupportTickets(): Promise<DashboardData["tickets"]> {
    const rows = await request<Array<{
      id: string; creatorId: string; subject: string; category: string; priority: string; status: string;
      createdAt: string; updatedAt: string; messages: Array<{ authorName: string; authorRole: string; body: string; createdAt: string }>;
      creator: { id: string; name: string; email: string; role: string } | null;
    }>>("/admin/support/tickets");
    const statusLabels: Record<string, DashboardData["tickets"][number]["status"]> = {
      OPEN: "Ouvert", IN_PROGRESS: "En cours", WAITING_USER: "En attente de l'utilisateur", RESOLVED: "Résolu",
    };
    return rows.map((ticket) => ({
      id: ticket.id, userId: ticket.creatorId, subject: ticket.subject,
      category: ({ BUG: "Problème technique", ACCOUNT: "Compte", QUESTION: "Question", OTHER: "Autre" } as Record<string, string>)[ticket.category] ?? ticket.category, priority: ticket.priority === "PRIORITY" ? "Prioritaire" : "À traiter",
      status: statusLabels[ticket.status] ?? "Ouvert", createdAt: ticket.createdAt,
      messages: ticket.messages.map((message) => ({ author: message.authorName, body: message.body, fromAdmin: message.authorRole === "ADMIN", createdAt: message.createdAt })),
      context: "Aucun diagnostic technique n’est joint à cette demande.",
      creatorName: ticket.creator?.name ?? "Compte supprimé", creatorRole: ticket.creator?.role === "SENIOR" ? "Senior" : "Famille",
      creatorEmail: ticket.creator?.email,
      updatedAt: ticket.updatedAt,
    } as DashboardData["tickets"][number]));
  },
  replyToTicket(id: string, body: string) {
    return request(`/admin/support/tickets/${encodeURIComponent(id)}/replies`, { method: "POST", body: JSON.stringify({ body }) });
  },
  updateTicketStatus(id: string, status: DashboardData["tickets"][number]["status"]) {
    const statusValues = { "Ouvert": "OPEN", "En cours": "IN_PROGRESS", "En attente de l'utilisateur": "WAITING_USER", "Résolu": "RESOLVED" };
    return request(`/admin/support/tickets/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ status: statusValues[status] }) });
  },
  async getHealth(): Promise<SystemHealth> {
    return request<SystemHealth>("/admin/health");
  },
  async getMonitoringEvents(limit = 50): Promise<MonitoringEvent[]> {
    const result = await request<{ items: MonitoringEvent[] }>(`/admin/monitoring/events?limit=${limit}`);
    return result.items;
  },
  getSettings(): Promise<AdminSettings> { return request<AdminSettings>("/admin/settings"); },
  saveSettings(settings: AdminSettings): Promise<AdminSettings> {
    return request<AdminSettings>("/admin/settings", { method: "PUT", body: JSON.stringify(settings) });
  },
  logout(): void {
    accessToken = null;
    adminName = "Administrateur";
    try {
      window.sessionStorage.removeItem(sessionTokenKey);
      window.sessionStorage.removeItem(sessionNameKey);
      window.sessionStorage.removeItem(legacySessionTokenKey);
      window.sessionStorage.removeItem(legacySessionNameKey);
    } catch {
      // The in-memory session is still cleared if browser storage is unavailable.
    }
  },
  async signOut(): Promise<boolean> {
    try {
      if (accessToken) await request<{ loggedOut: boolean }>("/admin/auth/logout", { method: "POST" });
      return true;
    } catch {
      // Always clear the browser session even if the API is temporarily unreachable.
      return false;
    } finally {
      this.logout();
    }
  },
  listSessions(): Promise<AdminSession[]> {
    return request<AdminSession[]>("/admin/auth/sessions");
  },
  revokeSession(id: string): Promise<{ revoked: boolean }> {
    return request<{ revoked: boolean }>(`/admin/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  async signOutAll(): Promise<boolean> {
    try {
      if (accessToken) await request<{ loggedOut: boolean }>("/admin/auth/logout-all", { method: "POST" });
      return true;
    } catch {
      return false;
    } finally {
      this.logout();
    }
  },
};
