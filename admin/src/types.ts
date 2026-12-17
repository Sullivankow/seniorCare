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
  city: string;
  lastActivity: string;
  checkin: string;
  appVersion: string;
  linkedUsers: string[];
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
  priority: "Prioritaire" | "À traiter" | "Question";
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
}

export interface DashboardData {
  users: AdminUser[];
  tickets: SupportTicket[];
  alerts: AdminAlert[];
  audit: AuditEvent[];
  activity: { day: string; users: number; checkins: number }[];
  metrics: { seniors: number; family: number; signupsToday: number; checkinsToday: number; alertsToday: number; alertsWeek: number };
}
