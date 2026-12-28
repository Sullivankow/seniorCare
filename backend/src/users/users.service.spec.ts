import * as bcrypt from 'bcryptjs';
import { UsersService } from './users.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { hasPremiumAccess } from '../common/premium-access';
import { resolvePlan, type PlanResolutionInput } from '../common/subscription-plans';

/** Mode payant : le mock rejoue la vraie résolution depuis les champs du compte. */
const paidModeBilling = () => ({
  effectivePlanOf: jest.fn(async (user: PlanResolutionInput) => resolvePlan(user)),
  effectivePremiumAccess: jest.fn(async (user: PlanResolutionInput) =>
    hasPremiumAccess(user.isBetaTester, user.betaAccessExpiresAt, user.subscriptionStatus),
  ),
});

interface RecordedCall {
  entity: string;
  op: 'delete' | 'update';
  arg: unknown;
}

describe('UsersService self-service account deletion', () => {
  const password = 'current-password-123';

  const buildHarness = async (role: string) => {
    const user = {
      id: 'user-id',
      role,
      fullName: 'Test User',
      passwordHash: await bcrypt.hash(password, 4),
      profilePhotoKey: 'profile/key.jpg',
    };
    const query = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(user),
    };
    const repo = {
      createQueryBuilder: jest.fn().mockReturnValue(query),
      findOne: jest.fn().mockResolvedValue(user),
    };
    const calls: RecordedCall[] = [];
    const manager = {
      getRepository: jest.fn((entity: { name: string }) => ({
        find: jest.fn(async () => [{ storageKey: `${entity.name}/key` }]),
        delete: jest.fn(async (arg: unknown) => {
          calls.push({ entity: entity.name, op: 'delete', arg });
        }),
        update: jest.fn(async (...args: unknown[]) => {
          calls.push({ entity: entity.name, op: 'update', arg: args });
        }),
      })),
    };
    const dataSource = { transaction: jest.fn(async (run: (m: unknown) => unknown) => run(manager)) };
    const profileStorage = { remove: jest.fn() };
    const photoStorage = { remove: jest.fn() };
    const voiceStorage = { remove: jest.fn() };
    const prescriptionStorage = { remove: jest.fn() };
    const realtime = { disconnectUser: jest.fn() };
    const audit = { record: jest.fn() };
    const service = new UsersService(
      repo as never,
      dataSource as never,
      profileStorage as never,
      photoStorage as never,
      voiceStorage as never,
      prescriptionStorage as never,
      realtime as unknown as RealtimeGateway,
      audit as never,
      paidModeBilling() as never,
    );
    return { service, calls, dataSource, profileStorage, photoStorage, prescriptionStorage, realtime, audit };
  };

  it('deletes only family-scoped rows for a family account', async () => {
    const harness = await buildHarness('FAMILY');

    await expect(harness.service.deleteOwnAccount('user-id', password))
      .resolves.toEqual({ deleted: true });

    const deletes = harness.calls.filter((call) => call.op === 'delete');
    expect(deletes).toContainEqual({ entity: 'FamilyPhoto', op: 'delete', arg: { uploadedByFamilyId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'Prescription', op: 'delete', arg: { uploadedByFamilyId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'SupportTicket', op: 'delete', arg: { creatorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'PushToken', op: 'delete', arg: { userId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'HelpRequest', op: 'delete', arg: { familyId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'SeniorLink', op: 'delete', arg: { familyId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'User', op: 'delete', arg: { id: 'user-id' } });
    expect(deletes.some((call) => call.arg !== null && typeof call.arg === 'object' && 'seniorId' in call.arg)).toBe(false);
    expect(harness.calls).toContainEqual({ entity: 'Alert', op: 'update', arg: [{ resolvedById: 'user-id' }, { resolvedById: null }] });
    expect(harness.calls).toContainEqual({ entity: 'Alert', op: 'update', arg: [{ handledById: 'user-id' }, { handledById: null }] });
    expect(harness.profileStorage.remove).toHaveBeenCalledWith('profile/key.jpg');
    expect(harness.photoStorage.remove).toHaveBeenCalledWith('FamilyPhoto/key');
    expect(harness.prescriptionStorage.remove).toHaveBeenCalledWith('Prescription/key');
    expect(harness.realtime.disconnectUser).toHaveBeenCalledWith('user-id');
  });

  it('keeps the senior deletion scope for a senior account', async () => {
    const harness = await buildHarness('SENIOR');

    await expect(harness.service.deleteOwnAccount('user-id', password))
      .resolves.toEqual({ deleted: true });

    const deletes = harness.calls.filter((call) => call.op === 'delete');
    expect(deletes).toContainEqual({ entity: 'FamilyPhoto', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'CheckIn', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'User', op: 'delete', arg: { id: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'SupportTicket', op: 'delete', arg: { creatorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'PushToken', op: 'delete', arg: { userId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'HelpRequest', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'DailyItem', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'Medication', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'MedicationIntake', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'Specialist', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(deletes).toContainEqual({ entity: 'HealthProfile', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(harness.audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'ACCOUNT_DELETED' }));
  });

  it('refuses deletion with a wrong password without touching data', async () => {
    const harness = await buildHarness('FAMILY');

    await expect(harness.service.deleteOwnAccount('user-id', 'wrong-password'))
      .rejects.toThrow('Mot de passe actuel incorrect.');

    expect(harness.dataSource.transaction).not.toHaveBeenCalled();
    expect(harness.realtime.disconnectUser).not.toHaveBeenCalled();
  });

  it('cleans help requests when the console deletes a family account', async () => {
    const harness = await buildHarness('FAMILY');

    await expect(harness.service.deleteAdminManagedAccount('user-id', 'admin-id'))
      .resolves.toEqual({ deleted: true });

    expect(harness.calls).toContainEqual({ entity: 'HelpRequest', op: 'delete', arg: { familyId: 'user-id' } });
  });

  it('covers help requests and intakes when the console deletes a senior account', async () => {
    const harness = await buildHarness('SENIOR');

    await expect(harness.service.deleteAdminManagedAccount('user-id', 'admin-id'))
      .resolves.toEqual({ deleted: true });

    expect(harness.calls).toContainEqual({ entity: 'HelpRequest', op: 'delete', arg: { seniorId: 'user-id' } });
    expect(harness.calls).toContainEqual({ entity: 'MedicationIntake', op: 'delete', arg: { seniorId: 'user-id' } });
  });

  it('refuses self-service deletion for an administrator account', async () => {
    const harness = await buildHarness('ADMIN');

    await expect(harness.service.deleteOwnAccount('user-id', password))
      .rejects.toThrow("La suppression d'un compte administrateur passe par la console.");

    expect(harness.dataSource.transaction).not.toHaveBeenCalled();
  });
});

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
      paidModeBilling() as never,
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
    subscriptionPlan: 'FAMILLE',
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
      paidModeBilling() as never,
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
    expect(profile).toMatchObject({ isBetaTester: true, premiumAccess: true, effectivePlan: 'FAMILLE_PLUS' });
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
    expect(profile).toMatchObject({ isBetaTester: false, premiumAccess: false, effectivePlan: 'ESSENTIEL' });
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

describe('UsersService subscriptions', () => {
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
      paidModeBilling() as never,
    );
    return { service, repo, audit };
  };
  const account = () => ({
    id: 'user-id',
    fullName: 'Test User',
    email: 'test@example.com',
    role: 'FAMILY',
    isBetaTester: false,
    betaAccessExpiresAt: null,
    subscriptionStatus: 'NONE',
    subscriptionPlan: 'FAMILLE',
  });

  it('assigns a paid plan and resolves it in the returned profile', async () => {
    const user = account();
    const { service, repo, audit } = buildService(user);

    const profile = await service.setSubscription('user-id', 'admin-id', 'ACTIVE', 'FAMILLE_PLUS');

    expect(user.subscriptionStatus).toBe('ACTIVE');
    expect(user.subscriptionPlan).toBe('FAMILLE_PLUS');
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'SUBSCRIPTION_UPDATED' }));
    expect(profile).toMatchObject({ subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE_PLUS', effectivePlan: 'FAMILLE_PLUS', premiumAccess: true });
  });

  it('returns to the free plan when the subscription lapses', async () => {
    const user = { ...account(), subscriptionStatus: 'ACTIVE', subscriptionPlan: 'FAMILLE_PLUS' };
    const { service } = buildService(user);

    const profile = await service.setSubscription('user-id', 'admin-id', 'EXPIRED', 'FAMILLE_PLUS');

    expect(profile).toMatchObject({ subscriptionStatus: 'EXPIRED', effectivePlan: 'ESSENTIEL', premiumAccess: false });
  });

  it('exposes full access in profiles while paid mode is off', async () => {
    const user = account();
    const repo = {
      findOne: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (value) => value),
    };
    const freeBilling = {
      effectivePlanOf: jest.fn().mockResolvedValue('FAMILLE_PLUS'),
      effectivePremiumAccess: jest.fn().mockResolvedValue(true),
    };
    const service = new UsersService(
      repo as never, {} as never, {} as never, {} as never, {} as never, {} as never,
      {} as never, { record: jest.fn() } as never, freeBilling as never,
    );

    const profile = await service.getCurrentProfile('user-id');

    expect(profile).toMatchObject({ subscriptionStatus: 'NONE', effectivePlan: 'FAMILLE_PLUS', premiumAccess: true });
    expect(freeBilling.effectivePlanOf).toHaveBeenCalledWith(user);
  });
});

describe('UsersService invite codes and profile revocation', () => {
  it('ignores invite codes of deactivated accounts', async () => {
    const repo = { findOne: jest.fn().mockResolvedValue(null) };
    const service = new UsersService(
      repo as never, {} as never, {} as never, {} as never,
      {} as never, {} as never, {} as never, {} as never,
      paidModeBilling() as never,
    );

    await service.findByInviteCode('abc123');

    expect(repo.findOne).toHaveBeenCalledWith({
      where: expect.objectContaining({ inviteCode: 'ABC123', isActive: true }),
    });
  });

  const buildProfileService = () => {
    const user = {
      id: 'user-id', fullName: 'Test User', email: 'old@example.com', phone: null,
      role: 'FAMILY', sessionVersion: 1, isBetaTester: false,
      betaAccessExpiresAt: null, subscriptionStatus: 'NONE', subscriptionPlan: 'FAMILLE',
      inviteCode: null, inviteCodeExpiresAt: null, profilePhotoUpdatedAt: null,
    };
    const repo = {
      findOne: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (value) => value),
    };
    const realtime = { disconnectUser: jest.fn() };
    const audit = { record: jest.fn() };
    const service = new UsersService(
      repo as never, {} as never, {} as never, {} as never,
      {} as never, {} as never,
      realtime as unknown as RealtimeGateway, audit as never,
      paidModeBilling() as never,
    );
    return { service, user, realtime, audit };
  };

  it('revokes sessions when the login email changes', async () => {
    const { service, user, realtime, audit } = buildProfileService();

    await service.updateProfile('user-id', { email: 'new@example.com' });

    expect(user.sessionVersion).toBe(2);
    expect(realtime.disconnectUser).toHaveBeenCalledWith('user-id');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'PROFILE_UPDATED' }));
  });

  it('keeps sessions when the profile changes without a new email', async () => {
    const { service, user, realtime } = buildProfileService();

    await service.updateProfile('user-id', { fullName: 'New Name' });

    expect(user.sessionVersion).toBe(1);
    expect(realtime.disconnectUser).not.toHaveBeenCalled();
  });
});
