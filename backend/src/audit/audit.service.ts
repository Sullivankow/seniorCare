import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { escapeLikeWildcards } from "../common/like-escape";

export interface AuditEntry {
  actorId: string | null;
  action: string;
  category: string;
  description: string;
  targetType?: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}

/** Centralized, append-only audit writer. Secrets and free-form message bodies must never be passed as details. */
@Injectable()
export class AuditService {
  /** Rétention glissante annoncée dans la politique de confidentialité. */
  private static readonly RETENTION_MONTHS = 12;
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly dataSource: DataSource) {}

  async record(entry: AuditEntry): Promise<void> {
    // Best-effort : l'audit est appelé sur les chemins critiques (inscription,
    // connexion) et ne doit jamais les casser si sa table est indisponible.
    try {
      await this.dataSource.query(
        `INSERT INTO audit_events ("actorId", action, category, description, "targetType", "targetId", details)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [entry.actorId, entry.action, entry.category, entry.description, entry.targetType ?? null,
          entry.targetId ?? null, JSON.stringify(entry.details ?? {})],
      );
      // Le journal contient des identifiants (acteurs, comptes visés) : purge
      // glissante à chaque écriture, volume d'audit faible oblige.
      await this.dataSource.query(
        `DELETE FROM audit_events WHERE "createdAt" < NOW() - make_interval(months => $1)`,
        [AuditService.RETENTION_MONTHS],
      );
    } catch (error) {
      this.logger.warn(
        `Écriture d'audit impossible (${entry.action}).`,
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  async list(limit = 100) {
    return this.dataSource.query(
      `SELECT e.id, e."createdAt" AS date, e.action, e.category, e.description,
        e."targetType", e."targetId", e.details, e."actorId" AS "actorId",
        COALESCE(actor."fullName", 'Compte supprimé') AS actor, actor.email AS "actorEmail",
        COALESCE(target_user."fullName", actor."fullName") AS "accountName",
        COALESCE(target_user.email, actor.email) AS "accountEmail"
       FROM audit_events e
       LEFT JOIN users actor ON actor.id = e."actorId"
       LEFT JOIN users target_user ON e."targetType" = 'user' AND e."targetId" = target_user.id::text
       ORDER BY e."createdAt" DESC LIMIT $1`, [limit],
    );
  }

  /** Search the recent history by actor or affected account without exposing credentials. */
  async search(search = "", page = 1, limit = 100) {
    const term = search.trim().slice(0, 120);
    const parameters: unknown[] = [];
    let where = "";
    if (term) {
      parameters.push(`%${escapeLikeWildcards(term)}%`);
      where = `WHERE e.action ILIKE $1 ESCAPE '\\' OR e.category ILIKE $1 ESCAPE '\\' OR e.description ILIKE $1 ESCAPE '\\'
        OR actor."fullName" ILIKE $1 ESCAPE '\\' OR actor.email ILIKE $1 ESCAPE '\\'
        OR target_user."fullName" ILIKE $1 ESCAPE '\\' OR target_user.email ILIKE $1 ESCAPE '\\'
        OR e."targetId" ILIKE $1 ESCAPE '\\'`;
    }
    const joins = `FROM audit_events e
       LEFT JOIN users actor ON actor.id = e."actorId"
       LEFT JOIN users target_user ON e."targetType" = 'user' AND e."targetId" = target_user.id::text`;
    const totalRows = await this.dataSource.query(`SELECT count(*)::int AS total ${joins} ${where}`, parameters);
    const total = Number(totalRows[0]?.total ?? 0);
    const safeLimit = Math.min(100, Math.max(1, limit));
    parameters.push(safeLimit, (Math.max(1, page) - 1) * safeLimit);
    const items = await this.dataSource.query(
      `SELECT e.id, e."createdAt" AS date, e.action, e.category, e.description,
        e."targetType", e."targetId", e.details, e."actorId" AS "actorId",
        COALESCE(actor."fullName", 'Compte supprimé') AS actor, actor.email AS "actorEmail",
        COALESCE(target_user."fullName", actor."fullName") AS "accountName",
        COALESCE(target_user.email, actor.email) AS "accountEmail"
       ${joins} ${where}
       ORDER BY e."createdAt" DESC LIMIT $${parameters.length - 1} OFFSET $${parameters.length}`,
      parameters,
    );
    return { items, total, page: Math.max(1, page), limit: safeLimit };
  }
}
