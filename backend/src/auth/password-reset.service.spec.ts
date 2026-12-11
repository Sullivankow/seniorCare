import { BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { PasswordResetService } from './password-reset.service';

describe('PasswordResetService', () => {
  const users = {
    findByEmail: jest.fn(),
    setPasswordResetToken: jest.fn(),
    resetPasswordByToken: jest.fn(),
  };
  const config = { get: jest.fn() };
  let service: PasswordResetService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PasswordResetService(
      users as unknown as UsersService,
      config as unknown as ConfigService,
    );
  });

  it('returns an indistinguishable success result whether an account exists or not', async () => {
    const warning = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    users.findByEmail.mockResolvedValueOnce(null);
    const missingAccountResult = await service.requestReset('missing@example.com');

    users.findByEmail.mockResolvedValueOnce({ email: 'known@example.com' });
    users.setPasswordResetToken.mockResolvedValue(true);
    const knownAccountResult = await service.requestReset('known@example.com');

    expect(missingAccountResult).toEqual({ sent: true });
    expect(knownAccountResult).toEqual({ sent: true });
    expect(users.setPasswordResetToken).toHaveBeenCalledTimes(1);
    expect(warning).toHaveBeenCalledWith('SMTP non configuré. E-mail de réinitialisation non envoyé.');
    expect(warning).not.toHaveBeenCalledWith(expect.stringContaining('known@example.com'));
    warning.mockRestore();
  });

  it('rejects invalid or expired reset tokens and reports success after a valid reset', async () => {
    users.resetPasswordByToken.mockResolvedValueOnce(false);
    await expect(service.resetPassword('a'.repeat(43), 'a-new-password-long-enough'))
      .rejects.toBeInstanceOf(BadRequestException);

    users.resetPasswordByToken.mockResolvedValueOnce(true);
    await expect(service.resetPassword('b'.repeat(43), 'another-password-long-enough'))
      .resolves.toEqual({ reset: true });
  });
});
