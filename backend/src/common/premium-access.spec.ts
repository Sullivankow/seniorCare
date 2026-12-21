import { hasPremiumAccess, isBetaAccessActive } from './premium-access';

describe('isBetaAccessActive', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const future = new Date('2026-06-16T12:00:00Z');
  const past = new Date('2026-06-14T12:00:00Z');

  it('grants access while the flag is set and the expiry is in the future', () => {
    expect(isBetaAccessActive(true, future, now)).toBe(true);
  });

  it('accepts expiry dates provided as ISO strings', () => {
    expect(isBetaAccessActive(true, future.toISOString(), now)).toBe(true);
  });

  it.each([
    ['flag missing', true, null],
    ['flag unset', false, future],
    ['expiry passed', true, past],
    ['expiry exactly now', true, now],
    ['expiry invalid', true, 'not-a-date'],
  ])('denies access when %s', (_label, flag, expiresAt) => {
    expect(isBetaAccessActive(flag as boolean, expiresAt as Date | null, now)).toBe(false);
  });
});

describe('hasPremiumAccess', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const future = new Date('2026-06-16T12:00:00Z');

  it('grants access to an active subscription without beta', () => {
    expect(hasPremiumAccess(false, null, 'ACTIVE', now)).toBe(true);
  });

  it('grants access to an active beta without subscription', () => {
    expect(hasPremiumAccess(true, future, 'NONE', now)).toBe(true);
  });

  it.each([
    ['expired subscription', false, null, 'EXPIRED'],
    ['canceled subscription', false, null, 'CANCELED'],
    ['no beta and no subscription', false, null, 'NONE'],
  ])('denies access with %s', (_label, flag, expiresAt, status) => {
    expect(hasPremiumAccess(flag as boolean, expiresAt as null, status as 'NONE', now)).toBe(false);
  });
});
