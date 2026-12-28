import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../common/current-user.decorator';
import { Role } from '../common/role.enum';
import { UsersService } from '../users/users.service';
import { AdminSessionsService } from './admin-sessions.service';
import { BillingModeService } from '../billing/billing-mode.service';

/** Valide le token et expose l'identité plus les droits premium dans `request.user`. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
    private readonly adminSessions: AdminSessionsService,
    private readonly billing: BillingModeService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; email: string; role: AuthUser['role']; sessionVersion?: number; jti?: string }): Promise<AuthUser> {
    const user = await this.users.findById(payload.sub);
    if (!user || !user.isActive || payload.sessionVersion !== user.sessionVersion) {
      throw new UnauthorizedException('Session révoquée ou compte introuvable.');
    }
    let sessionId: string | undefined;
    if (user.role === Role.ADMIN) {
      // Les jetons admin émis avant le suivi par session (7 jours) sont rejetés :
      // chaque session active doit être traçable et révocable individuellement.
      if (!payload.jti) {
        throw new UnauthorizedException('Session administrateur invalide : reconnectez-vous.');
      }
      const session = await this.adminSessions.findActive(user.id, payload.jti);
      if (!session) {
        throw new UnauthorizedException('Session administrateur révoquée ou expirée.');
      }
      sessionId = session.id;
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
      sessionId,
      isBetaTester: user.isBetaTester,
      betaAccessExpiresAt: user.betaAccessExpiresAt,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionPlan: user.subscriptionPlan,
      // Pré-calculé ici (service injecté) pour que les guards synchrones en profitent sans requête.
      effectivePlan: await this.billing.effectivePlanOf(user),
    };
  }
}
