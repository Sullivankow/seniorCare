import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { UsersService } from '../users/users.service';
import { PasswordResetService } from './password-reset.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('PasswordResetService', () => {
  const users = {
    findByEmail: jest.fn(),
    setPasswordResetToken: jest.fn(),
    resetPasswordByToken: jest.fn(),
  };
  const config = { get: jest.fn() };
  const createTransport = nodemailer.createTransport as jest.Mock;
  const sendMail = jest.fn();
  let service: PasswordResetService;

  beforeEach(() => {
    jest.clearAllMocks();
    sendMail.mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail });
    service = new PasswordResetService(
      users as unknown as UsersService,
      config as unknown as ConfigService,
    );
  });

  const useSmtp = () => {
    config.get.mockImplementation((key: string, fallback?: unknown) => {
      if (key === 'SMTP_HOST') return 'smtp.example.com';
      if (key === 'MAIL_FROM') return 'Izivey <no-reply@example.com>';
      if (key === 'SMTP_PORT') return 587;
      if (key === 'SMTP_SECURE') return 'false';
      return fallback;
    });
  };

  it('fails closed for every account when no email can be sent', async () => {
    config.get.mockReturnValue(undefined);

    await expect(service.requestReset('missing@example.com'))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.requestReset('known@example.com'))
      .rejects.toBeInstanceOf(ServiceUnavailableException);

    // Checked before any lookup: no oracle on account existence.
    expect(users.findByEmail).not.toHaveBeenCalled();
    expect(users.setPasswordResetToken).not.toHaveBeenCalled();
  });

  it('returns an indistinguishable success result whether an account exists or not', async () => {
    useSmtp();
    users.findByEmail.mockResolvedValueOnce(null);
    const missingAccountResult = await service.requestReset('missing@example.com');

    users.findByEmail.mockResolvedValueOnce({ email: 'known@example.com' });
    users.setPasswordResetToken.mockResolvedValue(true);
    const knownAccountResult = await service.requestReset('known@example.com');

    expect(missingAccountResult).toEqual({ sent: true });
    expect(knownAccountResult).toEqual({ sent: true });
    expect(users.setPasswordResetToken).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('stays silent on delivery failure to avoid an account oracle', async () => {
    useSmtp();
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    sendMail.mockRejectedValueOnce(new Error('smtp down'));
    users.findByEmail.mockResolvedValue({ email: 'known@example.com' });
    users.setPasswordResetToken.mockResolvedValue(true);

    await expect(service.requestReset('known@example.com')).resolves.toEqual({ sent: true });

    expect(error).toHaveBeenCalledWith(
      'Impossible d’envoyer l’e-mail de réinitialisation.',
      expect.anything(),
    );
    error.mockRestore();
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
