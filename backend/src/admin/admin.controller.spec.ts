import { NotFoundException } from '@nestjs/common';
import { AdminController } from './admin.controller';

describe('AdminController storage usage', () => {
  const QUOTA_BYTES = 1024 * 1024 * 1024;
  const seniorRow = (overrides = {}) => ({
    id: 'senior-id',
    name: 'Jeanne Martin',
    role: 'SENIOR',
    ...overrides,
  });

  const buildController = () => {
    const dataSource = { query: jest.fn() };
    const quota = { usageForMany: jest.fn().mockResolvedValue({}), quotaBytes: QUOTA_BYTES };
    const controller = new AdminController(
      dataSource as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      quota as never,
    );
    return { controller, dataSource, quota };
  };

  it('exposes storage usage on a senior account', async () => {
    const { controller, dataSource, quota } = buildController();
    dataSource.query.mockResolvedValue([seniorRow()]);
    quota.usageForMany.mockResolvedValue({ 'senior-id': 123456 });

    const user = await controller.getUser('senior-id');

    expect(quota.usageForMany).toHaveBeenCalledWith(['senior-id']);
    expect(user).toMatchObject({
      storageUsedBytes: 123456,
      storageQuotaBytes: QUOTA_BYTES,
    });
  });

  it('leaves family usage empty while still exposing the quota', async () => {
    const { controller, dataSource, quota } = buildController();
    dataSource.query.mockResolvedValue([seniorRow({ id: 'family-id', role: 'FAMILY' })]);

    const user = await controller.getUser('family-id');

    expect(quota.usageForMany).not.toHaveBeenCalled();
    expect(user).toMatchObject({ storageUsedBytes: null, storageQuotaBytes: QUOTA_BYTES });
  });

  it('keeps rejecting unknown accounts before any usage lookup', async () => {
    const { controller, dataSource, quota } = buildController();
    dataSource.query.mockResolvedValue([]);

    await expect(controller.getUser('missing-id')).rejects.toBeInstanceOf(NotFoundException);

    expect(quota.usageForMany).not.toHaveBeenCalled();
  });

  it('batches a single usage lookup for the seniors of a page', async () => {
    const { controller, dataSource, quota } = buildController();
    dataSource.query
      .mockResolvedValueOnce([{ total: 3 }])
      .mockResolvedValueOnce([
        seniorRow({ id: 'senior-a' }),
        seniorRow({ id: 'family-b', role: 'FAMILY' }),
        seniorRow({ id: 'senior-c' }),
      ]);
    quota.usageForMany.mockResolvedValue({ 'senior-a': 10, 'senior-c': 30 });

    const page = await controller.listUsers('1', '20', '', '', '');

    expect(quota.usageForMany).toHaveBeenCalledTimes(1);
    expect(quota.usageForMany).toHaveBeenCalledWith(['senior-a', 'senior-c']);
    expect(page.items).toEqual([
      expect.objectContaining({ id: 'senior-a', storageUsedBytes: 10, storageQuotaBytes: QUOTA_BYTES }),
      expect.objectContaining({ id: 'family-b', storageUsedBytes: null }),
      expect.objectContaining({ id: 'senior-c', storageUsedBytes: 30 }),
    ]);
  });
});
