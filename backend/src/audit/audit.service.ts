import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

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
  constructor(private readonly dataSource: DataSource) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO audit_events ("actorId", action, category, description, "targetType", "targetId", details)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [entry.actorId, entry.action, entry.category, entry.description, entry.targetType ?? null,
        entry.targetId ?? null, JSON.stringify(entry.details ?? {})],
    );
  }

  async list(limit = 100) {
    return this.dataSource.query(
      `SELECT e.id, e."createdAt" AS date, e.action, e.category, e.description,
        e."targetType", e."targetId", e.details, COALESCE(u."fullName", 'Compte supprimé') AS actor
       FROM audit_events e LEFT JOIN users u ON u.id = e."actorId"
       ORDER BY e."createdAt" DESC LIMIT $1`, [limit],
    );
  }
}
