import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../common/current-user.decorator';
import { UsersService } from '../users/users.service';

/** Valide le token et expose l'identité plus les droits premium dans `request.user`. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private readonly users: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; email: string; role: AuthUser['role']; sessionVersion?: number }): Promise<AuthUser> {
    const user = await this.users.findById(payload.sub);
    if (!user || !user.isActive || payload.sessionVersion !== user.sessionVersion) {
      throw new UnauthorizedException('Session révoquée ou compte introuvable.');
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
      isBetaTester: user.isBetaTester,
      betaAccessExpiresAt: user.betaAccessExpiresAt,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionPlan: user.subscriptionPlan,
    };
  }
}
