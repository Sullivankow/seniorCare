import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Repository } from 'typeorm';
import { RateLimitBucket } from './rate-limit.entity';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard', () => {
  it('allows the configured attempts and then returns 429 with a retry delay', async () => {
    const resetAt = new Date(Date.now() + 60_000);
    const query = jest.fn()
      .mockResolvedValueOnce([{ hits: 1, resetAt }])
      .mockResolvedValueOnce([{ hits: 2, resetAt }])
      .mockResolvedValueOnce([{ hits: 3, resetAt }]);
    const repo = { query };
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        scope: 'login',
        limit: 2,
        windowMs: 15 * 60 * 1000,
      }),
    };
    const request = { ip: '192.0.2.10', user: undefined };
    const response = { setHeader: jest.fn() };
    const http = { getRequest: () => request, getResponse: () => response };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => http,
    } as unknown as ExecutionContext;
    const guard = new RateLimitGuard(
      reflector as unknown as Reflector,
      repo as unknown as Repository<RateLimitBucket>,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 429 });

    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
    // Hashing the key avoids storing raw IP addresses in the rate-limit table.
    expect(query.mock.calls[0][1][0]).not.toContain(request.ip);
  });
});
