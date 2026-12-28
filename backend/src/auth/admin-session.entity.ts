import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../users/user.entity";

/**
 * Session de console admin suivie côté serveur.
 * Chaque jeton admin porte l'identifiant de sa ligne dans le claim `jti` :
 * révoquer la ligne invalide ce jeton précis sans déconnecter les autres
 * sessions du même compte. La rotation globale (`sessionVersion`) reste le
 * filet de sécurité : changement de mot de passe, "tout déconnecter".
 */
@Entity("admin_sessions")
export class AdminSession {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index()
  @Column("uuid")
  adminId: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "adminId" })
  admin: User;

  /** IP observée à la création (derrière proxy : voir TRUST_PROXY). */
  @Column({ type: "varchar", length: 64, nullable: true })
  ip: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  userAgent: string | null;

  /** Échéance recopiée depuis ADMIN_JWT_EXPIRES_IN ; le JWT reste la source d'expiration. */
  @Column({ type: "timestamptz" })
  expiresAt: Date;

  /** Révocation explicite (logout, révocation ciblée) ; NULL = active. */
  @Column({ type: "timestamptz", nullable: true })
  revokedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
