import { Logger } from '@nestjs/common';
import { BillingModeService } from './billing-mode.service';

describe('BillingModeService', () => {
  const ESSENTIEL_ACCOUNT = {
    isBetaTester: false,
    betaAccessExpiresAt: null,
    subscriptionStatus: 'NONE',
    subscriptionPlan: 'FAMILLE',
  } as const;

  const buildService = (rows: Array<{ value: unknown }> | Error = []) => {
    const query = rows instanceof Error ? jest.fn().mockRejectedValue(rows) : jest.fn().mockResolvedValue(rows);
    const service = new BillingModeService({ query } as never);
    return { service, query };
  };

  it('reports paid mode only when the console switch is on', async () => {
    await expect(buildService([{ value: { paidModeEnabled: true } }]).service.isPaidModeEnabled()).resolves.toBe(true);
    await expect(buildService([{ value: { paidModeEnabled: false } }]).service.isPaidModeEnabled()).resolves.toBe(false);
  });

  it('stays free when the settings row is missing or predates the switch', async () => {
    await expect(buildService([]).service.isPaidModeEnabled()).resolves.toBe(false);
    await expect(buildService([{ value: {} }]).service.isPaidModeEnabled()).resolves.toBe(false);
    await expect(buildService([{ value: null }]).service.isPaidModeEnabled()).resolves.toBe(false);
  });

  it('falls back to free mode when the settings cannot be read', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    await expect(buildService(new Error('db down')).service.isPaidModeEnabled()).resolves.toBe(false);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('grants full access to every account while the switch is off', async () => {
    const { service } = buildService([]);

    await expect(service.effectivePlanOf({ ...ESSENTIEL_ACCOUNT })).resolves.toBe('FAMILLE_PLUS');
    await expect(service.effectivePremiumAccess({ ...ESSENTIEL_ACCOUNT })).resolves.toBe(true);
  });

  it('enforces subscribed plans once the switch is on', async () => {
    const { service } = buildService([{ value: { paidModeEnabled: true } }]);

    await expect(service.effectivePlanOf({ ...ESSENTIEL_ACCOUNT })).resolves.toBe('ESSENTIEL');
    await expect(service.effectivePremiumAccess({ ...ESSENTIEL_ACCOUNT })).resolves.toBe(false);
    await expect(service.effectivePlanOf({
      isBetaTester: false,
      betaAccessExpiresAt: null,
      subscriptionStatus: 'ACTIVE',
      subscriptionPlan: 'FAMILLE',
    })).resolves.toBe('FAMILLE');
  });
});
