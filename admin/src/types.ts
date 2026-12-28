export type Screen =
  | "overview"
  | "users"
  | "support"
  | "alerts"
  | "health"
  | "audit"
  | "settings";
export type UserRole = "Senior" | "Famille";
export type UserStatus = "Actif" | "Sans nouvelles" | "Désactivé";
export type TicketStatus =
  | "Ouvert"
  | "En cours"
  | "En attente de l'utilisateur"
  | "Résolu";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastActivity: string;
  checkin: string;
  linkedUsers: string[];
  isActive: boolean;
  phone: string | null;
  createdAt: string;
  profilePhotoUpdatedAt?: string | null;
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
  privacyPolicyAcceptedAt?: string | null;
  privacyPolicyVersion?: string | null;
  inviteCodeExpiresAt?: string | null;
  isBetaTester: boolean;
  betaAccessExpiresAt?: string | null;
  subscriptionStatus: "NONE" | "ACTIVE" | "EXPIRED" | "CANCELED";
  subscriptionPlan: "FAMILLE" | "FAMILLE_PLUS";
  effectivePlan: "ESSENTIEL" | "FAMILLE" | "FAMILLE_PLUS";
  premiumAccess: boolean;
  /** Octets stockés dans l'espace senior ; null pour les comptes famille. */
  storageUsedBytes: number | null;
  storageQuotaBytes: number;
}

export interface AdminUserPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SupportMessage {
  author: string;
  body: string;
  fromAdmin?: boolean;
  createdAt?: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: string;
  priority: "Prioritaire" | "À traiter";
  status: TicketStatus;
  createdAt: string;
  context?: string;
  messages: SupportMessage[];
  creatorName?: string;
  creatorRole?: string;
  creatorEmail?: string;
  updatedAt?: string;
}

export interface AdminAlert {
  id: string;
  severity: "Urgent" | "Préoccupant" | "À surveiller" | "Serein";
  type: string;
  person: string;
  date: string;
  detail: string;
  outcome: string;
}

export interface AuditEvent {
  id: string;
  date: string;
  action: string;
  description: string;
  actor: string;
  category: string;
  targetType?: string | null;
  targetId?: string | null;
  details?: Record<string, unknown>;
  actorId?: string | null;
  actorEmail?: string | null;
  accountName?: string | null;
  accountEmail?: string | null;
}

export interface SystemHealth {
  checkedAt: string;
  status: "operational" | "degraded" | "down";
  backend: { status: string; version: string; nodeVersion: string; uptimeSeconds: number; memoryRssBytes: number; heapUsedBytes: number };
  mobile: { configuredVersion: string | null; source: string };
  database: { status: string; responseTimeMs: number | null; version: string | null; sizeBytes: number | null; error?: string };
  push: { status: string; registeredDevices: number; lastRegisteredAt: string | null; attempts: number; delivered: number; failed: number; lastAttemptAt: string | null; lastSuccessAt: string | null; lastFailureAt: string | null; lastError: string | null };
  storage: { driver: string; databaseBytes: number | null; mediaObjects: number | null; trackedMediaBytes: number | null; filesystem: { totalBytes: number; availableBytes: number; usedBytes: number; usedPercent: number } | null };
  logs: { source: string; limit: number; items: Array<{ timestamp: string; level: "warn" | "error"; message: string }> };
  errors: { last15Min: number; last24h: number; lastAt: string | null; lastMessage: string | null };
}

export interface MonitoringEvent {
  id: string;
  createdAt: string;
  source: "backend" | "mobile" | "admin";
  level: "error" | "warning";
  kind: string;
  message: string;
  context: Record<string, unknown> | null;
}

export interface DashboardData {
  users: AdminUser[];
  tickets: SupportTicket[];
  alerts: AdminAlert[];
  audit: AuditEvent[];
  activity: { day: string; users: number; checkins: number }[];
  metrics: { seniors: number; family: number; totalUsers: number; signupsToday: number; checkinsToday: number; alertsToday: number; alertsWeek: number };
}
