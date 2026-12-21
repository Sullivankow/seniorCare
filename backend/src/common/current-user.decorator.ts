import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from './role.enum';
import type { SubscriptionStatus } from './premium-access';

/** Utilisateur authentifié, extrait du token JWT (voir JwtStrategy). */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  sessionVersion: number;
  /** Droits premium relus depuis le compte à chaque requête. */
  isBetaTester: boolean;
  betaAccessExpiresAt: Date | null;
  subscriptionStatus: SubscriptionStatus;
}

/** Usage : `@CurrentUser() user: AuthUser` dans un contrôleur protégé. */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
