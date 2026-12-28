import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { sanitizeLogMessage } from "../common/sanitize-log";
import type { MonitoringLevel, MonitoringSource } from "./monitoring-events.entity";

export interface MonitoringCapture {
  source: MonitoringSource;
  level: MonitoringLevel;
  kind: string;
  message: unknown;
  context?: Record<string, unknown>;
}

export interface MonitoringErrorSummary {
  last15Min: number;
  last24h: number;
  lastAt: string | null;
  lastMessage: string | null;
}

/**
 * Journal technique persisté, best-effort : la supervision ne doit jamais
 * casser les chemins métier si sa table est indisponible.
 */
@Injectable()
export class MonitoringService {
  /** Rétention glissante : seuls les événements récents sont conservés. */
  private static readonly RETENTION = 1000;
  private static readonly MAX_CONTEXT_BYTES = 4000;
  private readonly logger = new Logger(MonitoringService.name);

  constructor(private readonly dataSource: DataSource) {}

  async capture(event: MonitoringCapture): Promise<void> {
    try {
      const context = event.context ? JSON.stringify(event.context).slice(0, MonitoringService.MAX_CONTEXT_BYTES) : null;
      await this.dataSource.query(
        `INSERT INTO monitoring_events (source, level, kind, message, context)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [event.source, event.level, event.kind.slice(0, 120), sanitizeLogMessage(event.message), context],
      );
      // Rétention : supprime le surplus au-delà des N événements récents.
      await this.dataSource.query(
        `DELETE FROM monitoring_events WHERE id NOT IN (
           SELECT id FROM monitoring_events ORDER BY "createdAt" DESC LIMIT $1
         )`,
        [MonitoringService.RETENTION],
      );
    } catch (error) {
      this.logger.warn(
        `Écriture de supervision impossible (${event.kind}).`,
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  async recent(limit = 50): Promise<
    Array<{ id: string; createdAt: string; source: string; level: string; kind: string; message: string; context: Record<string, unknown> | null }>
  > {
    const bounded = Math.min(200, Math.max(1, Math.floor(limit) || 50));
    try {
      return await this.dataSource.query(
        `SELECT id, "createdAt", source, level, kind, message, context
         FROM monitoring_events ORDER BY "createdAt" DESC LIMIT $1`,
        [bounded],
      );
    } catch (error) {
      this.logger.warn(
        "Lecture des événements de supervision impossible.",
        error instanceof Error ? error.message : undefined,
      );
      return [];
    }
  }

  /** Compteurs d'erreurs pour la page santé de la console admin. */
  async errorSummary(): Promise<MonitoringErrorSummary> {
    const empty: MonitoringErrorSummary = { last15Min: 0, last24h: 0, lastAt: null, lastMessage: null };
    try {
      const rows = await this.dataSource.query(
        `SELECT count(*) FILTER (WHERE "createdAt" >= now() - interval '15 minutes')::int AS "last15Min",
                count(*) FILTER (WHERE "createdAt" >= now() - interval '24 hours')::int AS "last24h",
                max("createdAt") AS "lastAt"
         FROM monitoring_events WHERE level = 'error'`,
      );
      const last = await this.dataSource.query(
        `SELECT message FROM monitoring_events WHERE level = 'error' ORDER BY "createdAt" DESC LIMIT 1`,
      );
      return {
        last15Min: Number(rows[0]?.last15Min ?? 0),
        last24h: Number(rows[0]?.last24h ?? 0),
        lastAt: rows[0]?.lastAt ? new Date(rows[0].lastAt).toISOString() : null,
        lastMessage: typeof last[0]?.message === "string" ? last[0].message : null,
      };
    } catch (error) {
      this.logger.warn(
        "Calcul du résumé d'erreurs impossible.",
        error instanceof Error ? error.message : undefined,
      );
      return empty;
    }
  }
}
