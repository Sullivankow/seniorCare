import { ForbiddenException } from '@nestjs/common';
import { AuthUser } from './current-user.decorator';
import { Role } from './role.enum';
import { PremiumAccessGuard } from './premium-access.guard';

describe('PremiumAccessGuard', () => {
  const guard = new PremiumAccessGuard();
  const future = new Date(Date.now() + 86_400_000);
  const past = new Date(Date.now() - 86_400_000);

  const contextWithUser = (user?: Partial<AuthUser>) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as never;

  const familyUser = (overrides: Partial<AuthUser> = {}): AuthUser => ({
    id: 'family-id',
    email: 'family@example.com',
    role: Role.FAMILY,
    sessionVersion: 1,
    isBetaTester: false,
    betaAccessExpiresAt: null,
    subscriptionStatus: 'NONE',
    ...overrides,
  });

  it('lets seniors and admins through without premium rights', () => {
    expect(guard.canActivate(contextWithUser({ ...familyUser(), role: Role.SENIOR }))).toBe(true);
    expect(guard.canActivate(contextWithUser({ ...familyUser(), role: Role.ADMIN }))).toBe(true);
  });

  it('lets unauthenticated requests through to the JWT guard', () => {
    expect(guard.canActivate(contextWithUser(undefined))).toBe(true);
  });

  it('lets family members with an active beta or subscription through', () => {
    expect(guard.canActivate(contextWithUser(
      familyUser({ isBetaTester: true, betaAccessExpiresAt: future }),
    ))).toBe(true);
    expect(guard.canActivate(contextWithUser(
      familyUser({ subscriptionStatus: 'ACTIVE' }),
    ))).toBe(true);
  });

  it.each([
    ['no beta and no subscription', familyUser()],
    ['expired beta', familyUser({ isBetaTester: true, betaAccessExpiresAt: past })],
    ['expired subscription', familyUser({ subscriptionStatus: 'EXPIRED' })],
  ])('blocks family members with %s', (_label, user) => {
    let thrown: unknown;
    try {
      guard.canActivate(contextWithUser(user));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ForbiddenException);
    expect((thrown as ForbiddenException).getResponse()).toMatchObject({ code: 'PREMIUM_ACCESS_REQUIRED' });
  });
});
