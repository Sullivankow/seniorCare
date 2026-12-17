import type { DashboardData } from "../types";

const baseUrl = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000/api"
).replace(/\/$/, "");
let accessToken: string | null = null;
let adminName = "Administrateur";

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfterSeconds: number | null) {
    super(message);
    this.name = "AdminApiError";
  }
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
    accessToken = result.accessToken;
    adminName = result.user.fullName;
  },
  async register(fullName: string, email: string, password: string, registrationKey: string): Promise<void> {
    const result = await request<{ accessToken: string; user: { fullName: string } }>("/admin/auth/register", {
      method: "POST",
      headers: { "x-admin-registration-key": registrationKey },
      body: JSON.stringify({ fullName, email, password }),
    });
    accessToken = result.accessToken;
    adminName = result.user.fullName;
  },
  getAdminName(): string { return adminName; },
  async getDashboard(): Promise<DashboardData> {
    return request<DashboardData>("/admin/dashboard");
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
    return request(`/admin/support/tickets/${id}/replies`, { method: "POST", body: JSON.stringify({ body }) });
  },
  updateTicketStatus(id: string, status: DashboardData["tickets"][number]["status"]) {
    const statusValues = { "Ouvert": "OPEN", "En cours": "IN_PROGRESS", "En attente de l'utilisateur": "WAITING_USER", "Résolu": "RESOLVED" };
    return request(`/admin/support/tickets/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: statusValues[status] }) });
  },
  async getHealth(): Promise<{
    backend: string;
    database: string;
    push: string;
  }> {
    return request("/admin/health");
  },
  logout(): void {
    accessToken = null;
    adminName = "Administrateur";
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
};
