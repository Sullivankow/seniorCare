import "./monitoring/sentry-instrument";
import { NestFactory } from "@nestjs/core";
import { RequestMethod, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { DiagnosticLogger } from "./diagnostics/diagnostic-logger";
import { resolveCorsOrigin } from "./common/cors-origins";
import { RealtimeIoAdapter } from "./realtime/realtime-io.adapter";
import { MAX_ADMIN_JWT_EXPIRES_MS, resolveAuthDurations } from "./auth/session-duration";
import { resolveStorageQuotaBytes } from "./storage-quota/storage-quota.config";

/**
 * Point d'entrée de l'API.
 * - Préfixe global /api
 * - Validation automatique des DTO (class-validator)
 * - Documentation Swagger sur http://localhost:3000/docs
 */
async function bootstrap() {
  const logger = new DiagnosticLogger();
  const app = await NestFactory.create(AppModule, { logger });
  const config = app.get(ConfigService);
  assertProductionConfig(config);

  // Les sondes de disponibilité restent hors préfixe et sans auth pour les
  // reverse proxies et la supervision externe.
  app.setGlobalPrefix("api", {
    exclude: [
      { path: "health", method: RequestMethod.GET },
      { path: "health/ready", method: RequestMethod.GET },
    ],
  });
  // Derrière un reverse proxy (TRUST_PROXY=1), Express lit l'IP réelle dans
  // X-Forwarded-For pour le rate limiting. Sans proxy, rester à false : un
  // client direct pourrait sinon usurper son IP et contourner les quotas.
  if (process.env.TRUST_PROXY === "1") {
    app.getHttpAdapter().getInstance().set("trust proxy", 1);
  }
  // En-têtes de sécurité. Pas de CSP : l'API ne sert aucun HTML aux navigateurs
  // (Swagger excepté en développement, incompatible avec une CSP stricte).
  app.use(helmet({ contentSecurityPolicy: false }));
  const realtimeAdapter = new RealtimeIoAdapter(app, config);
  app.useWebSocketAdapter(realtimeAdapter);
  app.enableCors({
    origin: resolveCorsOrigin(process.env.CORS_ORIGINS, process.env.NODE_ENV),
    exposedHeaders: ["Retry-After"], // Le client web peut lire le délai de déblocage.
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // supprime les champs non déclarés dans les DTO
      transform: true, // convertit les types (ex: "10" -> 10)
    }),
  );

  // Swagger documente aussi les routes admin : jamais exposé en production.
  if (process.env.NODE_ENV !== "production") {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("Izivey API")
      .setDescription(
        "API de suivi des seniors : pointage quotidien « tout va bien », alertes d'urgence et temps réel (Socket.IO, namespace /realtime).",
      )
      .setVersion("0.1.0")
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      "docs",
      app,
      SwaggerModule.createDocument(app, swaggerConfig),
    );
  }

  const port = Number(process.env.PORT) || 3000;
  // Redis doit être joint avant l'écoute quand il est configuré : un Redis
  // injoignable fait échouer le démarrage ici plutôt qu'en silence.
  await realtimeAdapter.connect();
  // 0.0.0.0 : indispensable pour que le téléphone (Expo Go) puisse joindre l'API sur le réseau local
  await app.listen(port, "0.0.0.0");
  logger.log(`API prête      : http://localhost:${port}/api`);
  if (process.env.NODE_ENV !== "production") {
    logger.log(`Swagger        : http://localhost:${port}/docs`);
  }
}

/** Échoue au démarrage plutôt qu'avec des réglages de développement silencieux. */
function assertProductionConfig(config: ConfigService): void {
  // Durées JWT validées dans tous les environnements : une valeur malformée
  // doit casser le démarrage, pas signer des jetons avec un repli silencieux.
  const isProduction = process.env.NODE_ENV === "production";
  resolveAuthDurations(config, isProduction
    ? { requireExplicitAdmin: true, maxAdminMs: MAX_ADMIN_JWT_EXPIRES_MS }
    : undefined);
  resolveStorageQuotaBytes(config);
  if (!isProduction) return;
  for (const key of ["DB_HOST", "DB_USERNAME", "DB_PASSWORD", "DB_NAME"]) {
    if (!config.get<string>(key)) throw new Error(`Configuration production incomplète : ${key} est requis.`);
  }
  if (!config.get<string>("JWT_SECRET") || config.get<string>("JWT_SECRET") === "change-me") {
    throw new Error("Configuration production incomplète : JWT_SECRET doit être un secret fort.");
  }
}
void bootstrap().catch((error: unknown) => {
  const logger = new DiagnosticLogger();
  logger.error("Échec du démarrage de l'API.", error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
