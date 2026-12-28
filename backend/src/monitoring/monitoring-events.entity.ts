import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

/** Source d'un événement technique : backend, app mobile ou console admin. */
export type MonitoringSource = "backend" | "mobile" | "admin";

/** Gravité : seules les erreurs alimentent les compteurs d'alerte. */
export type MonitoringLevel = "error" | "warning";

/**
 * Événement technique persisté (erreurs 5xx, incidents) consultable depuis
 * la console admin. Les messages sont assainis avant insertion : aucun
 * secret, e-mail ou numéro de téléphone ne doit y figurer.
 */
@Entity("monitoring_events")
@Index(["createdAt"])
export class MonitoringEvent {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: "varchar", length: 16 })
  source: string;

  @Column({ type: "varchar", length: 16 })
  level: string;

  /** Famille d'erreur, ex. "http.500". */
  @Column({ type: "varchar", length: 120 })
  kind: string;

  @Column({ type: "varchar", length: 500 })
  message: string;

  /** Contexte technique (méthode, route…) sans données personnelles. */
  @Column({ type: "jsonb", nullable: true })
  context: Record<string, unknown> | null;
}
