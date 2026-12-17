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
