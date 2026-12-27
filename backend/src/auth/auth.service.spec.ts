import { BadRequestException, UnauthorizedException } from '@nestjs/common';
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
  let service: AuthService;

  beforeEach(async () => {
    users = { findByEmailWithPassword: jest.fn() };
    jwt = { sign: jest.fn().mockReturnValue('signed-session-token') };
    service = new AuthService(users as unknown as UsersService, jwt as never, { get: jest.fn() } as never, { record: jest.fn() } as never);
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

    expect(jwt.sign).toHaveBeenCalledWith(expect.objectContaining({ sub: 'senior-id', sessionVersion: 4 }));
    expect(response.accessToken).toBe('signed-session-token');
    expect(response.user).not.toHaveProperty('passwordHash');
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
