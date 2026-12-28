import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { AuthUser } from "./current-user.decorator";
import { Role } from "./role.enum";
import { planAtLeast, resolvePlan, type SubscriptionPlan } from "./subscription-plans";

/**
 * Enforce une formule minimale côté serveur ; les comptes seniors et admin
 * ne sont pas concernés (le senior reste gratuit).
 * Les droits sont relus à chaque requête par JwtStrategy, sans requête supplémentaire.
 * En cas de niveau insuffisant, le client reçoit `requiredPlan` et affiche
 * son écran de formules (code PREMIUM_ACCESS_REQUIRED), sans déconnecter.
 */
export function RequirePlan(minimum: SubscriptionPlan) {
  @Injectable()
  class PlanAccessGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const actor = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
      if (!actor || actor.role !== Role.FAMILY) return true;
      // Formule pré-calculée par JwtStrategy (lancement gratuit inclus), repli local sinon.
      if (planAtLeast(actor.effectivePlan ?? resolvePlan(actor), minimum)) return true;
      throw new ForbiddenException({
        code: "PREMIUM_ACCESS_REQUIRED",
        requiredPlan: minimum,
        message: "Votre formule ne donne pas accès à cette fonction. Découvrez les formules Izivey pour la débloquer.",
      });
    }
  }
  return PlanAccessGuard;
}

/** Compatibilité : l'ancien premium binaire correspond au niveau Famille. */
export const PremiumAccessGuard = RequirePlan("FAMILLE");
