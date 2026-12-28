import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RATE_LIMIT_KEY, RateLimitOptions } from './rate-limit.decorator';
import { RateLimitGuard } from './rate-limit.guard';
import { CheckinsController } from '../checkins/checkins.controller';
import { AlertsController } from '../alerts/alerts.controller';

/**
 * Verrouille le throttle anti-abus des créations : le guard doit protéger
 * la route et ses quotas doivent rester larges devant un usage légitime
 * (un SOS véritable ne doit jamais être bloqué).
 */
describe('Throttled routes', () => {
  const metadataOf = (controller: object, method: string): RateLimitOptions =>
    Reflect.getMetadata(RATE_LIMIT_KEY, controller[method as keyof object]) as RateLimitOptions;

  const guardsOf = (controller: object, method: string): unknown[] =>
    (Reflect.getMetadata(GUARDS_METADATA, controller[method as keyof object]) as unknown[] | undefined) ?? [];

  it('throttles check-in creation per account', () => {
    expect(metadataOf(CheckinsController.prototype, 'create')).toEqual({
      scope: 'checkin-create',
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    expect(guardsOf(CheckinsController.prototype, 'create')).toContain(RateLimitGuard);
  });

  it('throttles SOS creation with a wide safety margin', () => {
    expect(metadataOf(AlertsController.prototype, 'create')).toEqual({
      scope: 'alert-create',
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    expect(guardsOf(AlertsController.prototype, 'create')).toContain(RateLimitGuard);
  });

  it('leaves reads unthrottled', () => {
    expect(metadataOf(CheckinsController.prototype, 'last')).toBeUndefined();
    expect(metadataOf(AlertsController.prototype, 'myActive')).toBeUndefined();
  });
});
