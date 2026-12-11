import { SetMetadata } from "@nestjs/common";

export const RATE_LIMIT_KEY = "seniorcare:rate-limit";

export interface RateLimitOptions {
  scope: string;
  limit: number;
  windowMs: number;
}

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_KEY, options);
