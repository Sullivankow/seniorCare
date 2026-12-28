import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users/users.service';
import { Role } from '../common/role.enum';

describe('JwtStrategy', () => {
  const config = { getOrThrow: jest.fn().mockReturnValue('test-secret') };
  const users = { findById: jest.fn() };
  const sessions = { findActive: jest.fn() };
  const billing = { effectivePlanOf: jest.fn().mockResolvedValue('ESSENTIEL') };
  const strategy = new JwtStrategy(
    config as unknown as ConfigService,
    users as unknown as UsersService,
    sessions as never,
    billing as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('rejects a token after the account session version changes', async () => {
    users.findById.mockResolvedValue({ id: 'user-id', isActive: true, sessionVersion: 5 });

    await expect(strategy.validate({
      sub: 'user-id',
      email: 'person@example.com',
      role: Role.FAMILY,
      sessionVersion: 4,
    })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects tokens issued before session-version claims were added', async () => {
    users.findById.mockResolvedValue({ id: 'user-id', isActive: true, sessionVersion: 0 });

    await expect(strategy.validate({
      sub: 'user-id',
      email: 'person@example.com',
      role: Role.FAMILY,
    })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token when its account no longer exists', async () => {
    users.findById.mockResolvedValue(null);

    await expect(strategy.validate({
      sub: 'deleted-user-id',
      email: 'person@example.com',
      role: Role.FAMILY,
      sessionVersion: 0,
    })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('leaves member tokens on the global session version without a session lookup', async () => {
    users.findById.mockResolvedValue({
      id: 'user-id',
      email: 'member@example.com',
      role: Role.FAMILY,
      isActive: true,
      sessionVersion: 2,
      isBetaTester: false,
      betaAccessExpiresAt: null,
      subscriptionStatus: 'NONE',
      subscriptionPlan: 'FAMILLE',
    });

    await expect(strategy.validate({
      sub: 'user-id',
      email: 'member@example.com',
      role: Role.FAMILY,
      sessionVersion: 2,
    })).resolves.toMatchObject({ id: 'user-id', role: Role.FAMILY });

    expect(sessions.findActive).not.toHaveBeenCalled();
  });

  it('rejects admin tokens issued before per-session tracking', async () => {
    users.findById.mockResolvedValue({ id: 'admin-id', role: Role.ADMIN, isActive: true, sessionVersion: 2 });

    await expect(strategy.validate({
      sub: 'admin-id',
      email: 'admin@example.com',
      role: Role.ADMIN,
      sessionVersion: 2,
    })).rejects.toBeInstanceOf(UnauthorizedException);

    expect(sessions.findActive).not.toHaveBeenCalled();
  });

  it('rejects admin tokens whose session is revoked or expired', async () => {
    users.findById.mockResolvedValue({ id: 'admin-id', role: Role.ADMIN, isActive: true, sessionVersion: 2 });
    sessions.findActive.mockResolvedValue(null);

    await expect(strategy.validate({
      sub: 'admin-id',
      email: 'admin@example.com',
      role: Role.ADMIN,
      sessionVersion: 2,
      jti: 'revoked-session-id',
    })).rejects.toBeInstanceOf(UnauthorizedException);

    expect(sessions.findActive).toHaveBeenCalledWith('admin-id', 'revoked-session-id');
  });

  it('exposes the admin session identifier after validating an active session', async () => {
    users.findById.mockResolvedValue({
      id: 'admin-id',
      email: 'admin@example.com',
      role: Role.ADMIN,
      isActive: true,
      sessionVersion: 2,
      isBetaTester: false,
      betaAccessExpiresAt: null,
      subscriptionStatus: 'NONE',
      subscriptionPlan: 'FAMILLE',
    });
    sessions.findActive.mockResolvedValue({ id: 'active-session-id' });

    await expect(strategy.validate({
      sub: 'admin-id',
      email: 'admin@example.com',
      role: Role.ADMIN,
      sessionVersion: 2,
      jti: 'active-session-id',
    })).resolves.toMatchObject({ id: 'admin-id', sessionId: 'active-session-id' });
  });

  it('precomputes the effective plan for guards', async () => {
    const account = {
      id: 'user-id',
      email: 'member@example.com',
      role: Role.FAMILY,
      isActive: true,
      sessionVersion: 2,
      isBetaTester: false,
      betaAccessExpiresAt: null,
      subscriptionStatus: 'NONE',
      subscriptionPlan: 'FAMILLE',
    };
    users.findById.mockResolvedValue(account);
    billing.effectivePlanOf.mockResolvedValue('FAMILLE_PLUS');

    await expect(strategy.validate({
      sub: 'user-id',
      email: 'member@example.com',
      role: Role.FAMILY,
      sessionVersion: 2,
    })).resolves.toMatchObject({ effectivePlan: 'FAMILLE_PLUS' });

    expect(billing.effectivePlanOf).toHaveBeenCalledWith(account);
  });

  it('uses the current account identity after validating a matching session', async () => {
    const betaAccessExpiresAt = new Date(Date.now() + 86_400_000);
    users.findById.mockResolvedValue({
      id: 'user-id',
      email: 'current@example.com',
      role: Role.SENIOR,
      isActive: true,
      sessionVersion: 2,
      isBetaTester: true,
      betaAccessExpiresAt,
      subscriptionStatus: 'NONE',
      subscriptionPlan: 'FAMILLE',
    });
    billing.effectivePlanOf.mockResolvedValue('FAMILLE_PLUS');

    await expect(strategy.validate({
      sub: 'user-id',
      email: 'old@example.com',
      role: Role.FAMILY,
      sessionVersion: 2,
    })).resolves.toEqual({
      id: 'user-id',
      email: 'current@example.com',
      role: Role.SENIOR,
      sessionVersion: 2,
      isBetaTester: true,
      betaAccessExpiresAt,
      subscriptionStatus: 'NONE',
      subscriptionPlan: 'FAMILLE',
      effectivePlan: 'FAMILLE_PLUS',
    });
  });
});
