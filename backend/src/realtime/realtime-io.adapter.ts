import { INestApplicationContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { resolveCorsOrigin } from "../common/cors-origins";

/**
 * La CORS Socket.IO ne peut pas se lire dans le décorateur (évalué avant le
 * chargement du .env) : cet adaptateur l'aligne sur CORS_ORIGINS au moment où
 * le serveur est créé, comme l'API HTTP.
 */
export class RealtimeIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly config: ConfigService,
  ) {
    super(app);
  }

  createIOServer(port: number, options?: Record<string, unknown>) {
    return super.createIOServer(port, {
      ...options,
      cors: {
        origin: resolveCorsOrigin(
          this.config.get<string>("CORS_ORIGINS"),
          this.config.get<string>("NODE_ENV"),
        ),
      },
    });
  }
}
