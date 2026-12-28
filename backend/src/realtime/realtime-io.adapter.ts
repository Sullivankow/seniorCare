import { INestApplicationContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient, type RedisClientType } from "redis";
import type { Server } from "socket.io";
import { resolveCorsOrigin } from "../common/cors-origins";

interface RedisPair {
  pub: RedisClientType;
  sub: RedisClientType;
}

/** Type exact attendu par IoAdapter.close, sans dépendre d'une copie de socket.io. */
type IoServer = Parameters<IoAdapter["close"]>[0];

/**
 * La CORS Socket.IO ne peut pas se lire dans le décorateur (évalué avant le
 * chargement du .env) : cet adaptateur l'aligne sur CORS_ORIGINS au moment où
 * le serveur est créé, comme l'API HTTP.
 *
 * Montée en charge : sans REDIS_URL, le temps réel reste en mémoire locale
 * (défaut, dev et déploiement mono-instance). Avec REDIS_URL, les rooms et
 * les émissions sont partagées entre instances via Redis ; un Redis
 * injoignable fait alors échouer le démarrage bruyamment plutôt que de
 * perdre silencieusement les évènements des autres instances.
 */
export class RealtimeIoAdapter extends IoAdapter {
  private redis: RedisPair | null = null;
  private warnedMemory = false;

  constructor(
    app: INestApplicationContext,
    private readonly config: ConfigService,
  ) {
    super(app);
  }

  /**
   * Connecte les clients Redis pub/sub. À appeler au démarrage (main.ts)
   * avant app.listen(), sans quoi createIOServer reste en mémoire locale.
   * Lève une erreur si REDIS_URL est renseignée mais injoignable.
   */
  async connect(timeoutMs = 15_000): Promise<void> {
    const redisUrl = this.config.get<string>("REDIS_URL");
    if (!redisUrl) return;
    const label = describeRedisUrl(redisUrl);
    // createClient() infère des génériques plus larges que le RedisClientType
    // par défaut : l'assertion confine cette bizarrerie de typage node-redis ici.
    const pub = createClient({ url: redisUrl }) as RedisClientType;
    const sub = pub.duplicate();
    for (const [name, client] of [["pub", pub], ["sub", sub]] as const) {
      // Sans écouteur, une erreur réseau lèverait une exception non attrapée.
      // Après la connexion initiale, le client se reconnecte seul.
      client.on("error", (error: unknown) =>
        this.logger.error(
          `Client Redis ${name} (${label}) en erreur.`,
          error instanceof Error ? error.message : undefined,
        ),
      );
    }
    try {
      await withTimeout(
        Promise.all([pub.connect(), sub.connect()]).catch((error: unknown) => {
          throw new Error(
            `Redis injoignable (${label}) : ${error instanceof Error ? error.message : "erreur inconnue"}.`,
          );
        }),
        timeoutMs,
        `Redis injoignable (${label}) : connexion impossible en ${timeoutMs / 1000} s.`,
      );
    } catch (error) {
      await Promise.allSettled([pub.disconnect(), sub.disconnect()]);
      throw error;
    }
    this.redis = { pub, sub };
    this.logger.log(`Adaptateur temps réel Redis activé (${label}, multi-instance).`);
  }

  /** Mode effectif, utile aux diagnostics. */
  getMode(): "memory" | "redis" {
    return this.redis ? "redis" : "memory";
  }

  createIOServer(port: number, options?: Record<string, unknown>) {
    const server = super.createIOServer(port, {
      ...options,
      cors: {
        origin: resolveCorsOrigin(
          this.config.get<string>("CORS_ORIGINS"),
          this.config.get<string>("NODE_ENV"),
        ),
      },
    }) as Server;
    this.attachAdapter(server);
    return server;
  }

  /** Attache l'adaptateur Redis quand connect() a réussi. */
  attachAdapter(server: Pick<Server, "adapter">): void {
    if (!this.redis) {
      if (!this.warnedMemory) {
        this.warnedMemory = true;
        this.logger.log(
          "Temps réel en mémoire locale (mono-instance). Renseignez REDIS_URL pour plusieurs instances.",
        );
      }
      return;
    }
    server.adapter(createAdapter(this.redis.pub, this.redis.sub));
  }

  override async close(server: IoServer): Promise<void> {
    await super.close(server);
    if (this.redis) {
      const { pub, sub } = this.redis;
      this.redis = null;
      await Promise.allSettled([pub.quit(), sub.quit()]);
    }
  }
}

/** Libellé de log sans secret : le mot de passe éventuel de l'URL est masqué. */
function describeRedisUrl(redisUrl: string): string {
  try {
    const parsed = new URL(redisUrl);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "URL Redis invalide";
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}
