import { User } from '../types';

/** Formules de l'espace Famille, miroir du catalogue servi par l'API. */
export type SubscriptionPlan = 'ESSENTIEL' | 'FAMILLE' | 'FAMILLE_PLUS';

export interface PlanCatalogEntry {
  plan: SubscriptionPlan;
  name: string;
  tagline: string;
  monthlyPriceEur: number | null;
  annualPriceEur: number | null;
  maxSeniors: number | null;
  historyDays: number | null;
  highlights: string[];
  highlighted: boolean;
}

const RANK: Record<SubscriptionPlan, number> = { ESSENTIEL: 0, FAMILLE: 1, FAMILLE_PLUS: 2 };

/** Formule effective du compte, avec repli pour les sessions mises en cache avant les formules. */
export function effectivePlanOf(user: User | null | undefined): SubscriptionPlan {
  const plan = user?.effectivePlan;
  if (plan === 'ESSENTIEL' || plan === 'FAMILLE' || plan === 'FAMILLE_PLUS') return plan;
  return user?.premiumAccess ? 'FAMILLE' : 'ESSENTIEL';
}

export function planAtLeast(user: User | null | undefined, minimum: SubscriptionPlan): boolean {
  return RANK[effectivePlanOf(user)] >= RANK[minimum];
}

export function planDisplayName(plan: SubscriptionPlan): string {
  return plan === 'ESSENTIEL' ? 'Essentiel' : plan === 'FAMILLE' ? 'Famille' : 'Famille Plus';
}

/** 6.99 → « 6,99 € », avec l'équivalent mensuel pour l'annuel. */
export function formatPrice(euros: number): string {
  return `${euros.toFixed(2).replace('.', ',')} €`;
}

export function seniorsLabel(maxSeniors: number | null): string {
  if (maxSeniors === null) return 'Proches suivis illimités';
  return maxSeniors > 1 ? `${maxSeniors} proches suivis` : '1 proche suivi';
}

export function historyLabel(historyDays: number | null): string {
  if (historyDays === null) return 'Historique illimité';
  if (historyDays >= 365) return '12 mois d’historique';
  return `${historyDays} jours d’historique`;
}
