import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { Role } from '../common/role.enum';
import { RegisterDto } from './dto/register.dto';
import { validate } from 'class-validator';

describe('AuthService', () => {
  const password = 'un-mot-de-passe-de-test';
  let users: { findByEmailWithPassword: jest.Mock };
  let jwt: { sign: jest.Mock };
  let billing: { effectivePlanOf: jest.Mock; effectivePremiumAccess: jest.Mock };
  let service: AuthService;

  beforeEach(async () => {
    users = { findByEmailWithPassword: jest.fn() };
    jwt = { sign: jest.fn().mockReturnValue('signed-session-token') };
    billing = {
      effectivePlanOf: jest.fn().mockResolvedValue('ESSENTIEL'),
      effectivePremiumAccess: jest.fn().mockResolvedValue(false),
    };
    service = new AuthService(users as unknown as UsersService, jwt as never, { get: jest.fn() } as never, { record: jest.fn() } as never, { create: jest.fn(), revoke: jest.fn(), revokeAll: jest.fn(), listActive: jest.fn() } as never, billing as never);
  });

  it('issues a session containing the current revocation version after valid credentials', async () => {
    users.findByEmailWithPassword.mockResolvedValue({
      id: 'senior-id',
      email: 'senior@example.com',
      fullName: 'Jeanne Martin',
      role: Role.SENIOR,
      isActive: true,
      inviteCode: 'AB23CD',
      inviteCodeExpiresAt: new Date('2030-01-01T00:00:00Z'),
      profilePhotoUpdatedAt: null,
      sessionVersion: 4,
      passwordHash: await bcrypt.hash(password, 4),
    });

    const response = await service.login({ email: 'senior@example.com', password });

    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'senior-id', sessionVersion: 4 }),
      { expiresIn: '7d' },
    );
    expect(response.accessToken).toBe('signed-session-token');
    expect(response.user).not.toHaveProperty('passwordHash');
  });

  it('exposes the effective billing plan in the login response', async () => {
    users.findByEmailWithPassword.mockResolvedValue({
      id: 'family-id',
      email: 'family@example.com',
      fullName: 'Paul Martin',
      role: Role.FAMILY,
      isActive: true,
      inviteCode: null,
      inviteCodeExpiresAt: null,
      profilePhotoUpdatedAt: null,
      sessionVersion: 1,
      passwordHash: await bcrypt.hash(password, 4),
    });
    billing.effectivePlanOf.mockResolvedValue('FAMILLE_PLUS');
    billing.effectivePremiumAccess.mockResolvedValue(true);

    const response = await service.login({ email: 'family@example.com', password });

    expect(response.user).toMatchObject({ effectivePlan: 'FAMILLE_PLUS', premiumAccess: true });
  });

  it('uses the same credential error for an unknown account and a wrong password', async () => {
    users.findByEmailWithPassword.mockResolvedValueOnce(null);
    const missingAccountError = service.login({ email: 'missing@example.com', password });

    users.findByEmailWithPassword.mockResolvedValueOnce({
      passwordHash: await bcrypt.hash('another-password', 4),
      isActive: true,
    });
    const wrongPasswordError = service.login({ email: 'senior@example.com', password });

    await expect(missingAccountError).rejects.toMatchObject({
      constructor: UnauthorizedException,
      message: 'E-mail ou mot de passe incorrect.',
    });
    await expect(wrongPasswordError).rejects.toMatchObject({
      constructor: UnauthorizedException,
      message: 'E-mail ou mot de passe incorrect.',
    });
  });

  it('requires 12 characters for newly registered passwords', async () => {
    const registration = Object.assign(new RegisterDto(), {
      fullName: 'Jeanne Martin',
      email: 'jeanne@example.com',
      password: '123456',
      role: Role.SENIOR,
      termsAccepted: true,
      privacyPolicyAccepted: true,
    });

    const errors = await validate(registration);

    expect(errors.some(({ property }) => property === 'password')).toBe(true);
  });
});

describe('AuthService public registration guard', () => {
  const buildService = () => {
    const users = { findByEmail: jest.fn(), create: jest.fn(), revokeSessions: jest.fn() };
    const audit = { record: jest.fn() };
    const service = new AuthService(
      users as unknown as UsersService,
      { sign: jest.fn().mockReturnValue('token') } as never,
      { get: jest.fn() } as never,
      audit as never,
      { create: jest.fn(), revoke: jest.fn(), revokeAll: jest.fn(), listActive: jest.fn() } as never,
      { effectivePlanOf: jest.fn().mockResolvedValue('ESSENTIEL'), effectivePremiumAccess: jest.fn().mockResolvedValue(false) } as never,
    );
    return { service, users, audit };
  };

  const validRegistration = (overrides = {}) => Object.assign(new RegisterDto(), {
    fullName: 'Jeanne Martin',
    email: 'jeanne@example.com',
    password: 'a-long-enough-password',
    role: Role.SENIOR,
    termsAccepted: true,
    privacyPolicyAccepted: true,
  }, overrides);

  it('rejects the ADMIN role at the DTO boundary', async () => {
    const errors = await validate(validRegistration({ role: Role.ADMIN }));

    expect(errors.some(({ property }) => property === 'role')).toBe(true);
  });

  it('accepts senior and family roles at the DTO boundary', async () => {
    for (const role of [Role.SENIOR, Role.FAMILY]) {
      const errors = await validate(validRegistration({ role }));

      expect(errors).toEqual([]);
    }
  });

  it('rejects overlong passwords at the DTO boundary', async () => {
    const errors = await validate(validRegistration({ password: 'x'.repeat(129) }));

    expect(errors.some(({ property }) => property === 'password')).toBe(true);
  });

  it('refuses to persist an ADMIN account even if validation were bypassed', async () => {
    const { service, users } = buildService();

    await expect(service.register(validRegistration({ role: 'ADMIN' })))
      .rejects.toBeInstanceOf(BadRequestException);

    expect(users.create).not.toHaveBeenCalled();
  });

  it('revokes member sessions on explicit logout', async () => {
    const { service, users, audit } = buildService();

    await expect(service.logoutMember('user-id', Role.SENIOR)).resolves.toEqual({ loggedOut: true });

    expect(users.revokeSessions).toHaveBeenCalledWith('user-id');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGOUT' }));
  });
});

describe('AuthService admin sessions', () => {
  const password = 'un-mot-de-passe-admin-de-test';

  const buildService = (configValues: Record<string, string | undefined> = {}) => {
    const users = {
      findByEmailWithPassword: jest.fn(),
      revokeSessions: jest.fn(),
      disconnectUserSession: jest.fn(),
    };
    const jwt = { sign: jest.fn().mockReturnValue('signed-admin-token') };
    const config = { get: jest.fn((key: string) => configValues[key]) };
    const audit = { record: jest.fn() };
    const sessions = {
      create: jest.fn(async (input: { expiresAt: Date }) => ({
        id: 'admin-session-id',
        ...input,
      })),
      revoke: jest.fn(),
      revokeAll: jest.fn(),
      listActive: jest.fn(),
    };
    const service = new AuthService(
      users as unknown as UsersService,
      jwt as never,
      config as never,
      audit as never,
      sessions as never,
      { effectivePlanOf: jest.fn().mockResolvedValue('ESSENTIEL'), effectivePremiumAccess: jest.fn().mockResolvedValue(false) } as never,
    );
    return { service, users, jwt, audit, sessions };
  };

  const adminAccount = async (overrides = {}) => ({
    id: 'admin-id',
    email: 'admin@example.com',
    fullName: 'Admin Test',
    role: Role.ADMIN,
    isActive: true,
    inviteCode: null,
    inviteCodeExpiresAt: null,
    profilePhotoUpdatedAt: null,
    sessionVersion: 2,
    passwordHash: await bcrypt.hash(password, 4),
    ...overrides,
  });

  it('signs admin tokens with the short admin duration and a session identifier', async () => {
    const { service, users, jwt, sessions } = buildService();
    users.findByEmailWithPassword.mockResolvedValue(await adminAccount());
    const beforeLogin = Date.now();

    const response = await service.loginAdmin(
      { email: 'admin@example.com', password },
      { ip: '203.0.113.10', userAgent: 'Mozilla/5.0' },
    );

    expect(sessions.create).toHaveBeenCalledWith(expect.objectContaining({
      adminId: 'admin-id',
      ip: '203.0.113.10',
      userAgent: 'Mozilla/5.0',
    }));
    const storedExpiry = sessions.create.mock.calls[0][0].expiresAt.getTime();
    expect(storedExpiry).toBeGreaterThanOrEqual(beforeLogin + 30 * 60 * 1000);
    expect(storedExpiry).toBeLessThanOrEqual(Date.now() + 30 * 60 * 1000);
    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'admin-id', sessionVersion: 2 }),
      { expiresIn: '30m', jwtid: 'admin-session-id' },
    );
    expect(response.accessToken).toBe('signed-admin-token');
  });

  it('honours an explicit admin duration', async () => {
    const { service, users, jwt } = buildService({ ADMIN_JWT_EXPIRES_IN: '1h' });
    users.findByEmailWithPassword.mockResolvedValue(await adminAccount());

    await service.loginAdmin({ email: 'admin@example.com', password });

    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'admin-id' }),
      { expiresIn: '1h', jwtid: 'admin-session-id' },
    );
  });

  it('uses the same credential error for non-admin accounts on the admin login', async () => {
    const { service, users, jwt, sessions } = buildService();
    users.findByEmailWithPassword.mockResolvedValue(await adminAccount({ role: Role.FAMILY }));

    await expect(service.loginAdmin({ email: 'family@example.com', password }))
      .rejects.toMatchObject({
        constructor: UnauthorizedException,
        message: 'E-mail ou mot de passe incorrect.',
      });

    expect(jwt.sign).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('revokes only the current admin session on logout', async () => {
    const { service, users, audit, sessions } = buildService();
    sessions.revoke.mockResolvedValue(true);

    await expect(service.logoutAdmin('admin-id', 'admin-session-id'))
      .resolves.toEqual({ loggedOut: true });

    expect(sessions.revoke).toHaveBeenCalledWith('admin-id', 'admin-session-id');
    expect(users.revokeSessions).not.toHaveBeenCalled();
    expect(users.disconnectUserSession).toHaveBeenCalledWith('admin-id', 'admin-session-id');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGOUT' }));
  });

  it('revokes every admin session on logout-all', async () => {
    const { service, users, audit, sessions } = buildService();

    await expect(service.logoutAdminAll('admin-id')).resolves.toEqual({ loggedOut: true });

    expect(sessions.revokeAll).toHaveBeenCalledWith('admin-id');
    expect(users.revokeSessions).toHaveBeenCalledWith('admin-id');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGOUT_ALL' }));
  });

  it('marks other admin sessions and flags the current one when listing', async () => {
    const { service, sessions } = buildService();
    sessions.listActive.mockResolvedValue([
      { id: 'current-id', createdAt: new Date(), expiresAt: new Date(), ip: '203.0.113.10', userAgent: 'A' },
      { id: 'other-id', createdAt: new Date(), expiresAt: new Date(), ip: null, userAgent: null },
    ]);

    const listed = await service.listAdminSessions('admin-id', 'current-id');

    expect(sessions.listActive).toHaveBeenCalledWith('admin-id');
    expect(listed).toEqual([
      expect.objectContaining({ id: 'current-id', current: true }),
      expect.objectContaining({ id: 'other-id', current: false }),
    ]);
  });

  it('revokes a targeted admin session and reports unknown ones', async () => {
    const { service, users, audit, sessions } = buildService();
    sessions.revoke.mockResolvedValue(true);

    await expect(service.revokeAdminSession('admin-id', 'other-id'))
      .resolves.toEqual({ revoked: true });

    expect(sessions.revoke).toHaveBeenCalledWith('admin-id', 'other-id');
    expect(users.disconnectUserSession).toHaveBeenCalledWith('admin-id', 'other-id');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'SESSION_REVOKED' }));

    sessions.revoke.mockResolvedValue(false);

    await expect(service.revokeAdminSession('admin-id', 'unknown-id'))
      .rejects.toBeInstanceOf(NotFoundException);
  });
});
