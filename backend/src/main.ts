import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { DiagnosticLogger } from "./diagnostics/diagnostic-logger";

/**
 * Point d'entrée de l'API.
 * - Préfixe global /api
 * - Validation automatique des DTO (class-validator)
 * - Documentation Swagger sur http://localhost:3000/docs
 */
async function bootstrap() {
  const logger = new DiagnosticLogger();
  const app = await NestFactory.create(AppModule, { logger });

  app.setGlobalPrefix("api");
  const allowedOrigins = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    // En production, une configuration vide désactive l'accès web CORS;
    // les applications natives continuent à appeler l'API sans en-tête Origin.
    origin: allowedOrigins.length > 0
      ? allowedOrigins
      : process.env.NODE_ENV === "production"
        ? false
        : true,
    exposedHeaders: ["Retry-After"], // Le client web peut lire le délai de déblocage.
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // supprime les champs non déclarés dans les DTO
      transform: true, // convertit les types (ex: "10" -> 10)
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle("SeniorCare API")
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

  const port = Number(process.env.PORT) || 3000;
  // 0.0.0.0 : indispensable pour que le téléphone (Expo Go) puisse joindre l'API sur le réseau local
  await app.listen(port, "0.0.0.0");
  logger.log(`API prête      : http://localhost:${port}/api`);
  logger.log(`Swagger        : http://localhost:${port}/docs`);
}
void bootstrap().catch((error: unknown) => {
  const logger = new DiagnosticLogger();
  logger.error("Échec du démarrage de l'API.", error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
