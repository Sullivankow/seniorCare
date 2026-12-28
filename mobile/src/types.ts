/** Types partagés : miroir des réponses de l'API NestJS. */
export type Role = "SENIOR" | "FAMILY";
export type SupportTicketStatus = "OPEN" | "IN_PROGRESS" | "WAITING_USER" | "RESOLVED";
export interface SupportTicketMessage {
  authorId: string;
  authorName: string;
  authorRole: "ADMIN" | Role;
  body: string;
  createdAt: string;
}
export interface SupportTicket {
  id: string;
  subject: string;
  category: "BUG" | "ACCOUNT" | "QUESTION" | "OTHER";
  priority: "NORMAL" | "PRIORITY";
  status: SupportTicketStatus;
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}
export type CheckInStatus = "OK" | "NOT_GREAT";
export type AlertStatus = "ACTIVE" | "RESOLVED";
export type DailyItemType = "TASK" | "APPOINTMENT";

export interface DailyItem {
  id: string;
  seniorId: string;
  createdBy: string;
  type: DailyItemType;
  title: string;
  description: string | null;
  location: string | null;
  companionName: string | null;
  specialistName: string | null;
  scheduledAt: string;
  endsAt: string | null;
  completed: boolean;
  createdAt: string;
}

/** Traitement saisi par un proche ; les horaires sont au format local HH:mm. */
export interface Medication {
  id: string;
  seniorId: string;
  createdBy: string;
  name: string;
  dosage: string;
  times: string[];
  instructions: string | null;
  createdAt: string;
}
export interface SeniorMedicationPlan {
  medications: Medication[];
  taken: { medicationId: string; scheduledDate: string; scheduledTime: string; takenAt: string }[];
}

/** Coordonnées des professionnels de santé partagées avec la famille liée. */
export interface Specialist {
  id: string;
  seniorId: string;
  createdBy: string;
  fullName: string;
  specialty: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  clinicName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Profil santé facultatif partagé avec les proches autorisés. */
export interface HealthProfile {
  id?: string;
  seniorId: string;
  updatedBy?: string;
  birthDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bloodType: string | null;
  allergies: string | null;
  conditions: string | null;
  medicalNotes: string | null;
  mobilityNeeds: string | null;
  communicationNeeds: string | null;
  emergencyInstructions: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  insuranceProvider: string | null;
  insuranceNumber: string | null;
  updatedAt?: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  /** Présent uniquement pour les seniors : code à donner à la famille. */
  inviteCode?: string | null;
  inviteCodeExpiresAt?: string | null;
  phone?: string | null;
  /** Version de cache du portrait privé, null si aucune photo n'est définie. */
  profilePhotoUpdatedAt?: string | null;
  /** Bêta accordée individuellement par l'administration. */
  isBetaTester?: boolean;
  betaAccessExpiresAt?: string | null;
  subscriptionStatus?: 'NONE' | 'ACTIVE' | 'EXPIRED' | 'CANCELED';
  /** Formule souscrite (ne s'applique que si l'abonnement est actif). */
  subscriptionPlan?: 'ESSENTIEL' | 'FAMILLE' | 'FAMILLE_PLUS';
  /** Formule effective calculée par le serveur : bêta, abonnement ou Essentiel. */
  effectivePlan?: 'ESSENTIEL' | 'FAMILLE' | 'FAMILLE_PLUS';
  /** Droit serveur calculé: bêta personnelle ou abonnement confirmé. */
  premiumAccess?: boolean;
}

export interface DirectoryContact {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  source: "family" | "personal";
}

export interface VoiceMessage {
  id: string;
  seniorId: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  createdAt: string;
}

export interface FamilyPhoto {
  id: string;
  seniorId: string;
  senderName: string;
  mimeType: string;
  fileSizeBytes: number;
  caption: string | null;
  memoryDate: string | null;
  surpriseDate: string | null;
  likedAt: string | null;
  createdAt: string;
}

export interface Prescription {
  id: string;
  seniorId: string;
  title: string;
  mimeType: string;
  fileSizeBytes: number;
  renewalDate?: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface CheckIn {
  id: string;
  seniorId: string;
  status: CheckInStatus;
  note?: string | null;
  createdAt: string;
}

export interface Alert {
  id: string;
  seniorId: string;
  status: AlertStatus;
  message?: string | null;
  /** Coordonnées ponctuelles, présentes uniquement si le senior a autorisé le GPS lors du SOS. */
  latitude?: number | null;
  longitude?: number | null;
  createdAt: string;
  resolvedAt?: string | null;
  handledById?: string | null;
  handledAt?: string | null;
  handledByName?: string | null;
}

/** Alerte résolue de l'archive, enrichie du nom du senior suivi. */
export interface ArchivedAlert extends Alert {
  senior: { id: string; fullName: string };
}

/** Carte du tableau de bord famille. */
export interface SeniorSummary {
  senior: { id: string; fullName: string; phone?: string | null; profilePhotoUpdatedAt?: string | null };
  lastCheckIn: CheckIn | null;
  activeAlert: Alert | null;
  checkInsToday?: CheckIn[];
  checkedInToday: boolean;
  tasksToday: DailyItem[];
  upcomingAppointments: DailyItem[];
}

/** Membre du cercle familial d'un proche suivi. */
export interface CircleMember {
  id: string;
  fullName: string;
  phone?: string | null;
  profilePhotoUpdatedAt?: string | null;
  isMe: boolean;
}
