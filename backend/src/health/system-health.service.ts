import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";
import { statfs } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DiagnosticLogger } from "../diagnostics/diagnostic-logger";
import { PushNotificationsService } from "../push-notifications/push-notifications.service";
import { MonitoringService } from "../monitoring/monitoring.service";

@Injectable()
export class SystemHealthService {
  private readonly logger = new Logger(SystemHealthService.name);
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly push: PushNotificationsService,
    private readonly monitoring: MonitoringService,
  ) {}

  async snapshot() {
    const checkedAt = new Date().toISOString();
    const startedAt = Date.now();
    let database: Record<string, unknown> = { status: "down", responseTimeMs: null, version: null, sizeBytes: null };
    let media: { objects: number; metadataBytes: number } | null = null;
    try {
      const dbRows = await this.dataSource.query(`SELECT current_setting('server_version') AS version, pg_database_size(current_database())::bigint AS "sizeBytes"`);
      database = {
        status: Date.now() - startedAt >= 1000 ? "degraded" : "operational",
        responseTimeMs: Date.now() - startedAt,
        version: String(dbRows[0]?.version ?? "inconnue"),
        sizeBytes: Number(dbRows[0]?.sizeBytes ?? 0),
      };
      try {
        const mediaRows = await this.dataSource.query(`
          SELECT sum(objects)::int AS objects, sum(bytes)::bigint AS "metadataBytes" FROM (
            SELECT count(*) AS objects, COALESCE(sum("fileSizeBytes"), 0) AS bytes FROM family_photos
            UNION ALL SELECT count(*), COALESCE(sum("fileSizeBytes"), 0) FROM voice_messages
            UNION ALL SELECT count(*), COALESCE(sum("fileSizeBytes"), 0) FROM prescriptions
            UNION ALL SELECT count(*) FILTER (WHERE "profilePhotoKey" IS NOT NULL), 0 FROM users
          ) media_sizes`);
        media = { objects: Number(mediaRows[0]?.objects ?? 0), metadataBytes: Number(mediaRows[0]?.metadataBytes ?? 0) };
      } catch {
        media = null;
      }
    } catch {
      this.logger.warn("Échec du contrôle de disponibilité de PostgreSQL.");
      database = { ...database, error: "Connexion ou requête de diagnostic impossible." };
    }

    let push = { status: "unknown", registeredDevices: 0, lastRegisteredAt: null as string | null,
      attempts: 0, delivered: 0, failed: 0, lastAttemptAt: null as string | null,
      lastSuccessAt: null as string | null, lastFailureAt: null as string | null, lastError: null as string | null };
    try { push = await this.push.healthSnapshot(); } catch {
      push.status = "unavailable";
    }

    let filesystem: Record<string, number> | null = null;
    const storageDriver = this.config.get<string>("MEDIA_STORAGE_DRIVER") ?? this.config.get<string>("VOICE_STORAGE_DRIVER", "local");
    if (storageDriver === "local") {
      try {
        const stats = await statfs(process.cwd());
        const totalBytes = Number(stats.blocks) * Number(stats.bsize);
        const availableBytes = Number(stats.bavail) * Number(stats.bsize);
        const usedBytes = Math.max(0, totalBytes - Number(stats.bfree) * Number(stats.bsize));
        filesystem = { totalBytes, availableBytes, usedBytes, usedPercent: totalBytes ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0 };
      } catch { filesystem = null; }
    }

    const backendVersion = this.config.get<string>("BACKEND_VERSION") ?? this.readBackendVersion();
    const mobileVersion = this.getMobileVersion();
    // Compteurs d'erreurs persistés (best-effort : zéros si la table manque).
    const errors = await this.monitoring.errorSummary();
    const dbStatus = String(database.status);
    const status = dbStatus === "down" ? "down"
      : dbStatus === "degraded" || push.status === "degraded" || errors.last15Min >= 5 ? "degraded" : "operational";
    return {
      checkedAt,
      status,
      backend: { status: "operational", version: backendVersion, nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()), memoryRssBytes: process.memoryUsage().rss,
        heapUsedBytes: process.memoryUsage().heapUsed },
      mobile: { configuredVersion: mobileVersion.version, source: mobileVersion.source },
      database,
      push,
      storage: { driver: storageDriver, databaseBytes: database.sizeBytes, mediaObjects: media?.objects ?? null,
        trackedMediaBytes: media?.metadataBytes ?? null, filesystem },
      logs: { source: "mémoire de cette instance", limit: 100, items: DiagnosticLogger.recent() },
      errors,
    };
  }

  private readBackendVersion(): string {
    try {
      const packageJson = JSON.parse(readFileSync(resolve(__dirname, "../../package.json"), "utf8")) as { version?: string };
      return packageJson.version ?? "inconnue";
    } catch {
      return process.env.npm_package_version ?? "inconnue";
    }
  }

  private getMobileVersion(): { version: string | null; source: string } {
    const configuredVersion = this.config.get<string>("MOBILE_APP_VERSION");
    if (configuredVersion) return { version: configuredVersion, source: "MOBILE_APP_VERSION" };
    try {
      const appConfig = JSON.parse(readFileSync(resolve(__dirname, "../../../mobile/app.json"), "utf8")) as { expo?: { version?: string } };
      if (appConfig.expo?.version) return { version: appConfig.expo.version, source: "mobile/app.json" };
    } catch { /* Backend-only deployments can provide MOBILE_APP_VERSION instead. */ }
    return { version: null, source: "non configurée" };
  }
}
