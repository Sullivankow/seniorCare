import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { AuthUser } from "./current-user.decorator";
import { Role } from "./role.enum";
import { hasPremiumAccess } from "./premium-access";

/**
 * Enforce l'accès premium côté serveur; les comptes seniors ne sont pas concernés.
 * Les droits sont relus à chaque requête par JwtStrategy, sans requête supplémentaire.
 */
@Injectable()
export class PremiumAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const actor = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!actor || actor.role !== Role.FAMILY) return true;
    if (hasPremiumAccess(actor.isBetaTester, actor.betaAccessExpiresAt, actor.subscriptionStatus)) return true;
    // En cas de fin de bêta ou de résiliation, la prochaine requête échoue ici et
    // le client affiche son écran premium (code PREMIUM_ACCESS_REQUIRED), sans déconnecter.
    throw new ForbiddenException({
      code: "PREMIUM_ACCESS_REQUIRED",
      message: "Un abonnement actif ou un accès bêta est nécessaire pour utiliser l'espace Famille.",
    });
  }
}
