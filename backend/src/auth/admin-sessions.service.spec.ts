import { AdminSessionsService } from './admin-sessions.service';
import { AdminSession } from './admin-session.entity';

describe('AdminSessionsService', () => {
  const buildService = () => {
    const repo = {
      create: jest.fn((value: Partial<AdminSession>) => value),
      save: jest.fn(async (value: Partial<AdminSession>) => ({
        id: 'session-id',
        ...value,
      })),
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    const service = new AdminSessionsService(repo as never);
    return { service, repo };
  };

  it('creates a session with its expiry and purges expired rows', async () => {
    const { service, repo } = buildService();
    const expiresAt = new Date(Date.now() + 1_800_000);

    const session = await service.create({
      adminId: 'admin-id',
      expiresAt,
      ip: '203.0.113.10',
      userAgent: 'Mozilla/5.0',
    });

    expect(repo.delete).toHaveBeenCalled();
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ adminId: 'admin-id', expiresAt }),
    );
    expect(repo.save).toHaveBeenCalled();
    expect(session.id).toBe('session-id');
  });

  it('truncates oversized metadata to fit the stored columns', async () => {
    const { service, repo } = buildService();

    await service.create({
      adminId: 'admin-id',
      expiresAt: new Date(Date.now() + 1_800_000),
      ip: '1'.repeat(100),
      userAgent: 'A'.repeat(600),
    });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ ip: '1'.repeat(64), userAgent: 'A'.repeat(500) }),
    );
  });

  it('only returns sessions that are neither revoked nor expired', async () => {
    const { service, repo } = buildService();
    const active = { id: 'session-id', adminId: 'admin-id' };
    repo.findOne.mockResolvedValue(active);

    await expect(service.findActive('admin-id', 'session-id')).resolves.toBe(active);

    expect(repo.findOne).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'session-id', adminId: 'admin-id' }),
    });
    repo.findOne.mockResolvedValue(null);

    await expect(service.findActive('admin-id', 'missing-id')).resolves.toBeNull();
  });

  it('revokes a single session without touching the others', async () => {
    const { service, repo } = buildService();
    repo.update.mockResolvedValue({ affected: 1 });

    await expect(service.revoke('admin-id', 'session-id')).resolves.toBe(true);

    expect(repo.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'session-id', adminId: 'admin-id' }),
      expect.objectContaining({ revokedAt: expect.any(Date) }),
    );
    repo.update.mockResolvedValue({ affected: 0 });

    await expect(service.revoke('admin-id', 'unknown-id')).resolves.toBe(false);
  });

  it('revokes every session of an admin at once', async () => {
    const { service, repo } = buildService();
    repo.update.mockResolvedValue({ affected: 3 });

    await expect(service.revokeAll('admin-id')).resolves.toBe(3);

    expect(repo.update).toHaveBeenCalledWith(
      expect.objectContaining({ adminId: 'admin-id' }),
      expect.objectContaining({ revokedAt: expect.any(Date) }),
    );
  });
});
