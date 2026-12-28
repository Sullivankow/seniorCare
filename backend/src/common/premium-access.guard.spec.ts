import { ForbiddenException } from '@nestjs/common';
import { AuthUser } from './current-user.decorator';
import { Role } from './role.enum';
import { PremiumAccessGuard, RequirePlan } from './premium-access.guard';

describe('RequirePlan', () => {
  const familyGuard = new (RequirePlan('FAMILLE'))();
  const plusGuard = new (RequirePlan('FAMILLE_PLUS'))();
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
    subscriptionPlan: 'FAMILLE',
    ...overrides,
  });

  const rejectionFor = (guard: { canActivate: (context: never) => boolean }, user: AuthUser): unknown => {
    let thrown: unknown;
    try {
      guard.canActivate(contextWithUser(user));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ForbiddenException);
    return (thrown as ForbiddenException).getResponse();
  };

  it('lets seniors, admins and unauthenticated requests through to the other guards', () => {
    expect(familyGuard.canActivate(contextWithUser({ ...familyUser(), role: Role.SENIOR }))).toBe(true);
    expect(plusGuard.canActivate(contextWithUser({ ...familyUser(), role: Role.ADMIN }))).toBe(true);
    expect(familyGuard.canActivate(contextWithUser(undefined))).toBe(true);
  });

  it('lets beta testers through every level', () => {
    const tester = familyUser({ isBetaTester: true, betaAccessExpiresAt: future });
    expect(familyGuard.canActivate(contextWithUser(tester))).toBe(true);
    expect(plusGuard.canActivate(contextWithUser(tester))).toBe(true);
  });

  it('enforces the subscribed plan level', () => {
    const family = familyUser({ subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE' });
    const plus = familyUser({ subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE_PLUS' });
    expect(familyGuard.canActivate(contextWithUser(family))).toBe(true);
    expect(familyGuard.canActivate(contextWithUser(plus))).toBe(true);
    expect(plusGuard.canActivate(contextWithUser(plus))).toBe(true);
    expect(rejectionFor(plusGuard, family)).toMatchObject({ code: 'PREMIUM_ACCESS_REQUIRED', requiredPlan: 'FAMILLE_PLUS' });
  });

  it.each([
    ['no beta and no subscription', familyUser()],
    ['expired beta', familyUser({ isBetaTester: true, betaAccessExpiresAt: past })],
    ['expired subscription', familyUser({ subscriptionStatus: 'EXPIRED' })],
  ])('blocks free family members with %s and names the required plan', (_label, user) => {
    expect(rejectionFor(familyGuard, user)).toMatchObject({ code: 'PREMIUM_ACCESS_REQUIRED', requiredPlan: 'FAMILLE' });
  });

  it('keeps the legacy guard on the Famille level', () => {
    const legacy = new PremiumAccessGuard();
    expect(legacy.canActivate(contextWithUser(familyUser({ subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE' })))).toBe(true);
    expect(rejectionFor(legacy, familyUser())).toMatchObject({ requiredPlan: 'FAMILLE' });
  });

  it('honours the effective plan precomputed by JwtStrategy', () => {
    expect(plusGuard.canActivate(contextWithUser(familyUser({ effectivePlan: 'FAMILLE_PLUS' })))).toBe(true);
  });

  it('grants access on the effective plan even when raw fields would not', () => {
    const launchUser = familyUser({ effectivePlan: 'FAMILLE_PLUS' });
    expect(launchUser.subscriptionStatus).toBe('NONE');
    expect(plusGuard.canActivate(contextWithUser(launchUser))).toBe(true);
  });
});
