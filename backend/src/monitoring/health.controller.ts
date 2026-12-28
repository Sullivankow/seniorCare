import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readBackendVersion(config: ConfigService): string {
  const configured = config.get<string>("BACKEND_VERSION");
  if (configured) return configured;
  try {
    const packageJson = JSON.parse(readFileSync(resolve(__dirname, "../../package.json"), "utf8")) as { version?: string };
    return packageJson.version ?? "inconnue";
  } catch {
    return process.env.npm_package_version ?? "inconnue";
  }
}

/**
 * Sondes publiques de disponibilité, hors préfixe /api et sans
 * authentification : destinées aux reverse proxies et à la supervision
 * externe (Uptime Kuma, etc.). Aucune donnée sensible n'est exposée.
 */
@ApiTags("Santé")
@Controller()
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  /** Vivacité : le processus répond. Toujours 200 si l'API tourne. */
  @Get("health")
  @ApiOperation({ summary: "Sonde de vivacité publique" })
  liveness() {
    return {
      status: "ok",
      service: "izivey-api",
      version: readBackendVersion(this.config),
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date().toISOString(),
    };
  }

  /** Aptitude : répond 200 si PostgreSQL répond, 503 sinon. */
  @Get("health/ready")
  @ApiOperation({ summary: "Sonde d'aptitude (inclut PostgreSQL)" })
  async readiness() {
    const startedAt = Date.now();
    try {
      await this.dataSource.query("SELECT 1");
    } catch {
      throw new ServiceUnavailableException("PostgreSQL ne répond pas.");
    }
    return {
      status: "ready",
      service: "izivey-api",
      version: readBackendVersion(this.config),
      databaseResponseTimeMs: Date.now() - startedAt,
      checkedAt: new Date().toISOString(),
    };
  }
}
