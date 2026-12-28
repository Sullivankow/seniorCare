import type { SubscriptionStatus } from "./premium-access";
import { isBetaAccessActive } from "./premium-access";

/**
 * Formules de l'espace Famille (le senior reste gratuit) :
 * - ESSENTIEL : gratuit, sécurité et nouvelles du jour pour 1 proche ;
 * - FAMILLE : vie quotidienne partagée (agenda, photos, vocaux, demandes d'aide) ;
 * - FAMILLE_PLUS : FAMILLE + dossier santé complet et suivi illimité.
 * Source unique : prix, limites et droits sont dérivés de ce fichier
 * (API publique `/subscription/plans`, guards, console admin).
 */
export type SubscriptionPlan = "ESSENTIEL" | "FAMILLE" | "FAMILLE_PLUS";

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = ["ESSENTIEL", "FAMILLE", "FAMILLE_PLUS"];

/** Niveau payant par défaut lorsqu'un abonnement actif n'a pas de formule connue. */
export const DEFAULT_PAID_PLAN: SubscriptionPlan = "FAMILLE";

/** La bêta ouvre tout : les testeurs valident l'ensemble des fonctions. */
export const BETA_PLAN: SubscriptionPlan = "FAMILLE_PLUS";

export interface PlanLimits {
  /** Nombre de seniors suivis, `null` = illimité. */
  maxSeniors: number | null;
  /** Profondeur de l'historique des pointages en jours, `null` = illimité. */
  historyDays: number | null;
}

export interface PlanCatalogEntry {
  plan: SubscriptionPlan;
  name: string;
  tagline: string;
  monthlyPriceEur: number | null;
  annualPriceEur: number | null;
  maxSeniors: number | null;
  historyDays: number | null;
  highlights: string[];
  /** Formule mise en avant dans l'écran d'abonnement. */
  highlighted: boolean;
}

export const PLAN_CATALOG: readonly PlanCatalogEntry[] = [
  {
    plan: "ESSENTIEL",
    name: "Essentiel",
    tagline: "L'indispensable pour garder le lien, gratuitement.",
    monthlyPriceEur: null,
    annualPriceEur: null,
    maxSeniors: 1,
    historyDays: 7,
    highlights: [
      "Pointages « Je vais bien » en temps réel",
      "Alertes SOS reçues et clôturées",
      "Tableau de bord du proche suivi",
      "Historique des 7 derniers jours",
    ],
    highlighted: false,
  },
  {
    plan: "FAMILLE",
    name: "Famille",
    tagline: "Le quotidien partagé avec vos proches.",
    monthlyPriceEur: 6.99,
    annualPriceEur: 69.99,
    maxSeniors: 3,
    historyDays: 365,
    highlights: [
      "Tout Essentiel, pour 3 proches suivis",
      "Agenda partagé et demandes d'aide",
      "Photos de famille et messages vocaux",
      "Historique des 12 derniers mois",
    ],
    highlighted: true,
  },
  {
    plan: "FAMILLE_PLUS",
    name: "Famille Plus",
    tagline: "Le dossier santé complet, sans limite.",
    monthlyPriceEur: 9.99,
    annualPriceEur: 99.99,
    maxSeniors: null,
    historyDays: null,
    highlights: [
      "Tout Famille, proches suivis illimités",
      "Traitements, ordonnances et rappels",
      "Fiche santé partageable en PDF",
      "Médecins spécialistes et support prioritaire",
    ],
    highlighted: false,
  },
];

const PLAN_RANK: Record<SubscriptionPlan, number> = { ESSENTIEL: 0, FAMILLE: 1, FAMILLE_PLUS: 2 };

export function isSubscriptionPlan(value: unknown): value is SubscriptionPlan {
  return typeof value === "string" && (SUBSCRIPTION_PLANS as readonly string[]).includes(value);
}

/** Ordre total des formules : un niveau supérieur ouvre les niveaux inférieurs. */
export function planAtLeast(plan: SubscriptionPlan, minimum: SubscriptionPlan): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[minimum];
}

export interface PlanResolutionInput {
  isBetaTester: boolean | null | undefined;
  betaAccessExpiresAt: Date | string | null | undefined;
  subscriptionStatus: SubscriptionStatus | null | undefined;
  subscriptionPlan?: SubscriptionPlan | string | null | undefined;
}

/**
 * Formule effective d'un compte famille : bêta active → Famille Plus,
 * abonnement confirmé → formule souscrite, sinon Essentiel (gratuit).
 * Une formule stockée inconnue retombe sur Famille, sans casser l'accès payé.
 */
export function resolvePlan(input: PlanResolutionInput, now: Date = new Date()): SubscriptionPlan {
  if (isBetaAccessActive(input.isBetaTester, input.betaAccessExpiresAt, now)) return BETA_PLAN;
  if (input.subscriptionStatus === "ACTIVE") {
    return isSubscriptionPlan(input.subscriptionPlan) && input.subscriptionPlan !== "ESSENTIEL"
      ? input.subscriptionPlan
      : DEFAULT_PAID_PLAN;
  }
  return "ESSENTIEL";
}

export function planLimits(plan: SubscriptionPlan): PlanLimits {
  const entry = PLAN_CATALOG.find((item) => item.plan === plan);
  // `null` signifie illimité : seul un plan inconnu retombe sur le gratuit.
  if (!entry) return { maxSeniors: 1, historyDays: 7 };
  return { maxSeniors: entry.maxSeniors, historyDays: entry.historyDays };
}

/** Un rattachement de plus reste-t-il possible avec cette formule ? */
export function canLinkSenior(plan: SubscriptionPlan, currentCount: number): boolean {
  const { maxSeniors } = planLimits(plan);
  return maxSeniors === null || currentCount < maxSeniors;
}

/** Borne basse de l'historique visible, `null` = sans limite. */
export function historySince(plan: SubscriptionPlan, now: Date = new Date()): Date | null {
  const { historyDays } = planLimits(plan);
  if (historyDays === null) return null;
  return new Date(now.getTime() - historyDays * 24 * 60 * 60 * 1000);
}
