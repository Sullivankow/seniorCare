import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users/users.service';
import { Role } from '../common/role.enum';

describe('JwtStrategy', () => {
  const config = { getOrThrow: jest.fn().mockReturnValue('test-secret') };
  const users = { findById: jest.fn() };
  const strategy = new JwtStrategy(
    config as unknown as ConfigService,
    users as unknown as UsersService,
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
    });
  });
});
