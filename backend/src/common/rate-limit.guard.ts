import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import { Repository } from "typeorm";
import { RATE_LIMIT_KEY, RateLimitOptions } from "./rate-limit.decorator";
import { RateLimitBucket } from "./rate-limit.entity";

interface RequestIdentity {
  ip?: string;
  socket?: { remoteAddress?: string };
  user?: { id: string };
}

/** Fixed-window limiter stocké en base, partagé par les instances et les redémarrages. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private callsSinceCleanup = 0;

  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(RateLimitBucket)
    private readonly repo: Repository<RateLimitBucket>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!options) return true;

    const request = context.switchToHttp().getRequest<RequestIdentity>();
    const client = request.ip ?? request.socket?.remoteAddress ?? "unknown";
    const actor = request.user?.id ?? "anonymous";
    const bucketKey = createHash("sha256")
      .update(`${options.scope}:${client}:${actor}`)
      .digest("hex");
    const rows = (await this.repo.query(
      `INSERT INTO "rate_limit_buckets" AS stored ("bucketKey", "windowStartedAt", "hits")
       VALUES ($1, NOW(), 1)
       ON CONFLICT ("bucketKey") DO UPDATE SET
         "windowStartedAt" = CASE
           WHEN stored."windowStartedAt" <= NOW() - make_interval(secs => $2::double precision) THEN NOW()
           ELSE stored."windowStartedAt"
         END,
         "hits" = CASE
           WHEN stored."windowStartedAt" <= NOW() - make_interval(secs => $2::double precision) THEN 1
           ELSE stored."hits" + 1
         END
       RETURNING "hits", "windowStartedAt" + make_interval(secs => $2::double precision) AS "resetAt"`,
      [bucketKey, options.windowMs / 1000],
    )) as Array<{ hits: number; resetAt: Date | string }>;
    // L'upsert porte sur une seule ligne : RETURNING renvoie toujours exactement un compteur.
    const bucket = rows[0];

    if (bucket.hits > options.limit) {
      const resetAt = new Date(bucket.resetAt).getTime();
      context.switchToHttp().getResponse<{
        setHeader: (name: string, value: string) => void;
      }>().setHeader(
        "Retry-After",
        String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))),
      );
      throw new HttpException(
        "Trop de tentatives. Réessayez plus tard.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.callsSinceCleanup += 1;
    if (this.callsSinceCleanup % 500 === 0) {
      await this.repo
        .createQueryBuilder()
        .delete()
        .where('"windowStartedAt" < NOW() - INTERVAL \'2 hours\'')
        .execute();
    }
    return true;
  }
}
