import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Role } from "../common/role.enum";
import type { SubscriptionPlan } from "../common/subscription-plans";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "enum", enum: Role })
  role: Role;

  @Column()
  fullName: string;

  /** Numéro joignable par les proches liés (renseigné volontairement dans le profil). */
  @Column({ type: "varchar", length: 30, nullable: true })
  phone: string | null;

  @Column({ unique: true })
  email: string;

  /** Hash bcrypt. `select: false` : jamais renvoyé par défaut dans les requêtes. */
  @Column({ select: false })
  passwordHash: string;

  /**
   * Code d'invitation (seniors uniquement). Le senior le donne à sa famille,
   * qui le saisit dans son app pour se rattacher à lui.
   */
  @Column({ type: "varchar", unique: true, nullable: true })
  inviteCode: string | null;

  @Column({ type: "timestamptz", nullable: true })
  inviteCodeExpiresAt: Date | null;

  /** Révoque toutes les sessions signées avec une version antérieure. */
  @Column({ type: "integer", default: 0 })
  sessionVersion: number;

  /** Désactivation administrative ; vérifiée à la connexion et à chaque requête JWT. */
  @Column({ type: "boolean", default: true })
  isActive: boolean;

  /** Préférences de notification par catégorie pour les comptes famille. */
  @Column({ type: "boolean", default: true })
  familyUrgencyNotificationsEnabled: boolean;

  @Column({ type: "boolean", default: true })
  familyHelpRequestNotificationsEnabled: boolean;

  /** Bêta accordée individuellement par l'administration; ne s'étend pas aux comptes liés. */
  @Column({ type: "boolean", default: false })
  isBetaTester: boolean;

  /** Échéance automatique de l'accès bêta (30 jours à partir de l'activation admin). */
  @Column({ type: "timestamptz", nullable: true })
  betaAccessExpiresAt: Date | null;

  /** État alimenté par les notifications serveur Apple/Google lors de l'intégration des achats. */
  @Column({ type: "varchar", length: 20, default: "NONE" })
  subscriptionStatus: "NONE" | "ACTIVE" | "EXPIRED" | "CANCELED";

  /** Formule souscrite (ne s'applique que si le statut est ACTIVE). */
  @Column({ type: "varchar", length: 20, default: "FAMILLE" })
  subscriptionPlan: SubscriptionPlan;

  @Column({ type: "varchar", length: 255, nullable: true, select: false })
  profilePhotoKey: string | null;

  @Column({ type: "varchar", length: 50, nullable: true, select: false })
  profilePhotoMimeType: string | null;

  @Column({ type: "timestamptz", nullable: true })
  profilePhotoUpdatedAt: Date | null;

  @Column({ type: "timestamptz", nullable: true })
  termsAcceptedAt: Date | null;

  @Column({ type: "varchar", length: 32, nullable: true })
  termsVersion: string | null;

  @Column({ type: "timestamptz", nullable: true })
  privacyPolicyAcceptedAt: Date | null;

  @Column({ type: "varchar", length: 32, nullable: true })
  privacyPolicyVersion: string | null;

  @Column({ type: "varchar", length: 64, nullable: true, select: false })
  resetPasswordTokenHash: string | null;

  @Column({ type: "timestamptz", nullable: true, select: false })
  resetPasswordExpiresAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
