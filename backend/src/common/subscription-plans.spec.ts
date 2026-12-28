import {
  BETA_PLAN,
  canLinkSenior,
  DEFAULT_PAID_PLAN,
  historySince,
  isSubscriptionPlan,
  PLAN_CATALOG,
  planAtLeast,
  planLimits,
  resolvePlan,
} from './subscription-plans';

describe('resolvePlan', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const future = new Date(now.getTime() + 86_400_000);
  const past = new Date(now.getTime() - 86_400_000);

  it('grants testers the top plan while the beta is active', () => {
    expect(resolvePlan({ isBetaTester: true, betaAccessExpiresAt: future, subscriptionStatus: 'NONE' }, now))
      .toBe(BETA_PLAN);
  });

  it('returns the subscribed plan for an active subscription', () => {
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE' }, now))
      .toBe('FAMILLE');
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE_PLUS' }, now))
      .toBe('FAMILLE_PLUS');
  });

  it('falls back to the default paid plan when the stored plan is unknown', () => {
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'ACTIVE', subscriptionPlan: 'GOLD' }, now))
      .toBe(DEFAULT_PAID_PLAN);
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'ACTIVE' }, now))
      .toBe(DEFAULT_PAID_PLAN);
  });

  it('returns the free plan without beta or active subscription', () => {
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'NONE' }, now))
      .toBe('ESSENTIEL');
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'EXPIRED', subscriptionPlan: 'FAMILLE_PLUS' }, now))
      .toBe('ESSENTIEL');
    expect(resolvePlan({ isBetaTester: false, betaAccessExpiresAt: null, subscriptionStatus: 'CANCELED', subscriptionPlan: 'FAMILLE' }, now))
      .toBe('ESSENTIEL');
    expect(resolvePlan({ isBetaTester: true, betaAccessExpiresAt: past, subscriptionStatus: 'NONE' }, now))
      .toBe('ESSENTIEL');
  });

  it('lets the beta win over an expired subscription', () => {
    expect(resolvePlan({ isBetaTester: true, betaAccessExpiresAt: future, subscriptionStatus: 'EXPIRED', subscriptionPlan: 'FAMILLE' }, now))
      .toBe(BETA_PLAN);
  });
});

describe('planAtLeast', () => {
  it('orders plans from free to full', () => {
    expect(planAtLeast('ESSENTIEL', 'ESSENTIEL')).toBe(true);
    expect(planAtLeast('FAMILLE', 'ESSENTIEL')).toBe(true);
    expect(planAtLeast('FAMILLE_PLUS', 'FAMILLE')).toBe(true);
    expect(planAtLeast('ESSENTIEL', 'FAMILLE')).toBe(false);
    expect(planAtLeast('FAMILLE', 'FAMILLE_PLUS')).toBe(false);
  });
});

describe('plan limits', () => {
  it('caps followed seniors per plan', () => {
    expect(canLinkSenior('ESSENTIEL', 0)).toBe(true);
    expect(canLinkSenior('ESSENTIEL', 1)).toBe(false);
    expect(canLinkSenior('FAMILLE', 2)).toBe(true);
    expect(canLinkSenior('FAMILLE', 3)).toBe(false);
    expect(canLinkSenior('FAMILLE_PLUS', 50)).toBe(true);
  });

  it('bounds history per plan', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    expect(historySince('ESSENTIEL', now)?.toISOString()).toBe('2026-06-08T12:00:00.000Z');
    expect(historySince('FAMILLE', now)?.toISOString()).toBe('2025-06-15T12:00:00.000Z');
    expect(historySince('FAMILLE_PLUS', now)).toBeNull();
  });

  it('validates stored plan values', () => {
    expect(isSubscriptionPlan('FAMILLE')).toBe(true);
    expect(isSubscriptionPlan('ESSENTIEL')).toBe(true);
    expect(isSubscriptionPlan('GOLD')).toBe(false);
    expect(isSubscriptionPlan(null)).toBe(false);
    expect(isSubscriptionPlan(undefined)).toBe(false);
  });
});

describe('PLAN_CATALOG', () => {
  it('exposes three ordered plans with consistent limits', () => {
    expect(PLAN_CATALOG.map((entry) => entry.plan)).toEqual(['ESSENTIEL', 'FAMILLE', 'FAMILLE_PLUS']);
    for (const entry of PLAN_CATALOG) {
      expect(planLimits(entry.plan)).toEqual({ maxSeniors: entry.maxSeniors, historyDays: entry.historyDays });
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.tagline.length).toBeGreaterThan(0);
      expect(entry.highlights.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('prices paid plans monthly and annually with a yearly discount', () => {
    const [free, family, plus] = PLAN_CATALOG;
    expect(free.monthlyPriceEur).toBeNull();
    expect(free.annualPriceEur).toBeNull();
    for (const entry of [family, plus]) {
      expect(entry.monthlyPriceEur).toBeGreaterThan(0);
      expect(entry.annualPriceEur).toBeGreaterThan(0);
      expect(entry.annualPriceEur as number).toBeLessThan((entry.monthlyPriceEur as number) * 12);
    }
    expect(plus.monthlyPriceEur as number).toBeGreaterThan(family.monthlyPriceEur as number);
  });

  it('highlights exactly the middle plan', () => {
    expect(PLAN_CATALOG.filter((entry) => entry.highlighted).map((entry) => entry.plan)).toEqual(['FAMILLE']);
  });
});
