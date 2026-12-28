import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { hasPremiumAccess } from "../common/premium-access";
import { resolvePlan, type PlanResolutionInput, type SubscriptionPlan } from "../common/subscription-plans";

/**
 * Interrupteur de monétisation, piloté depuis la console (Réglages → Mode payant).
 * Éteint (défaut, lancement) : tout compte bénéficie du plein accès, sans toucher
 * aux abonnements souscrits. Allumé : les formules s'appliquent normalement.
 * Bascule immédiate, sans redéploiement ni migration (réglage JSONB).
 */
@Injectable()
export class BillingModeService {
  private readonly logger = new Logger(BillingModeService.name);

  constructor(private readonly dataSource: DataSource) {}

  async isPaidModeEnabled(): Promise<boolean> {
    try {
      const rows = await this.dataSource.query(
        `SELECT value FROM admin_settings WHERE key = 'console' LIMIT 1`,
      );
      return rows[0]?.value?.paidModeEnabled === true;
    } catch (error) {
      this.logger.warn(
        "Lecture du mode payant impossible, repli sur le mode gratuit.",
        error instanceof Error ? error.message : undefined,
      );
      return false;
    }
  }

  /** Formule effective : plein accès pendant le lancement gratuit. */
  async effectivePlanOf(input: PlanResolutionInput): Promise<SubscriptionPlan> {
    if (!(await this.isPaidModeEnabled())) return "FAMILLE_PLUS";
    return resolvePlan(input);
  }

  /** Droit premium effectif, cohérent avec la formule résolue ci-dessus. */
  async effectivePremiumAccess(input: PlanResolutionInput): Promise<boolean> {
    if (!(await this.isPaidModeEnabled())) return true;
    return hasPremiumAccess(input.isBetaTester, input.betaAccessExpiresAt, input.subscriptionStatus);
  }
}
