import * as bcrypt from 'bcryptjs';
import { UsersService } from './users.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

describe('UsersService password revocation', () => {
  it('increments the session version and closes realtime sessions after reset', async () => {
    const user = {
      id: 'user-id',
      passwordHash: await bcrypt.hash('previous-password', 4),
      resetPasswordTokenHash: 'token-hash',
      resetPasswordExpiresAt: new Date(Date.now() + 60_000),
      sessionVersion: 3,
    };
    const query = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(user),
    };
    const repo = {
      createQueryBuilder: jest.fn().mockReturnValue(query),
      save: jest.fn().mockImplementation(async (value) => value),
    };
    const realtime = { disconnectUser: jest.fn() };
    const service = new UsersService(
      repo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      realtime as unknown as RealtimeGateway,
      { record: jest.fn() } as never,
    );

    await expect(service.resetPasswordByToken('token-hash', 'new-long-password'))
      .resolves.toBe(true);

    expect(user.sessionVersion).toBe(4);
    expect(user.resetPasswordTokenHash).toBeNull();
    expect(user.resetPasswordExpiresAt).toBeNull();
    expect(realtime.disconnectUser).toHaveBeenCalledWith('user-id');
  });
});

describe('UsersService beta access', () => {
  const baseUser = () => ({
    id: 'user-id',
    fullName: 'Test User',
    email: 'test@example.com',
    role: 'FAMILY',
    isBetaTester: false,
    betaAccessExpiresAt: null as Date | null,
    subscriptionStatus: 'NONE',
  });

  const buildService = (user: Record<string, unknown>) => {
    const repo = {
      findOne: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (value) => value),
    };
    const audit = { record: jest.fn() };
    const service = new UsersService(
      repo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      audit as never,
    );
    return { service, repo, audit };
  };

  it('enables beta access for 30 days and audits the change', async () => {
    const user = baseUser();
    const { service, repo, audit } = buildService(user);
    const before = Date.now();

    const profile = await service.setBetaAccess('user-id', 'admin-id', true);

    expect(user.isBetaTester).toBe(true);
    expect((user.betaAccessExpiresAt as Date).getTime())
      .toBeGreaterThanOrEqual(before + 30 * 24 * 60 * 60 * 1000);
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'BETA_ACCESS_ENABLED' }));
    expect(profile).toMatchObject({ isBetaTester: true, premiumAccess: true });
  });

  it('does not extend an already active beta', async () => {
    const expiresAt = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const user = { ...baseUser(), isBetaTester: true, betaAccessExpiresAt: expiresAt };
    const { service, repo, audit } = buildService(user);

    await service.setBetaAccess('user-id', 'admin-id', true);

    expect(user.betaAccessExpiresAt).toBe(expiresAt);
    expect(repo.save).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('disables an active beta and audits the change', async () => {
    const user = { ...baseUser(), isBetaTester: true, betaAccessExpiresAt: new Date(Date.now() + 1000) };
    const { service, audit } = buildService(user);

    const profile = await service.setBetaAccess('user-id', 'admin-id', false);

    expect(user.isBetaTester).toBe(false);
    expect(user.betaAccessExpiresAt).toBeNull();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'BETA_ACCESS_DISABLED' }));
    expect(profile).toMatchObject({ isBetaTester: false, premiumAccess: false });
  });

  it('cleans the stale flag when disabling an expired beta without auditing', async () => {
    const user = { ...baseUser(), isBetaTester: true, betaAccessExpiresAt: new Date(Date.now() - 1000) };
    const { service, repo, audit } = buildService(user);

    await service.setBetaAccess('user-id', 'admin-id', false);

    expect(user.isBetaTester).toBe(false);
    expect(user.betaAccessExpiresAt).toBeNull();
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(audit.record).not.toHaveBeenCalled();
  });
});
