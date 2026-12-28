import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from './role.enum';
import type { SubscriptionStatus } from './premium-access';
import type { SubscriptionPlan } from './subscription-plans';

/** Utilisateur authentifié, extrait du token JWT (voir JwtStrategy). */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  sessionVersion: number;
  /** Identifiant de session admin (`jti`) ; absent pour les jetons membres. */
  sessionId?: string;
  /** Formule effective calculée par JwtStrategy (lancement gratuit inclus). */
  effectivePlan?: SubscriptionPlan;
  /** Droits premium relus depuis le compte à chaque requête. */
  isBetaTester: boolean;
  betaAccessExpiresAt: Date | null;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPlan: SubscriptionPlan;
}

/** Usage : `@CurrentUser() user: AuthUser` dans un contrôleur protégé. */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
