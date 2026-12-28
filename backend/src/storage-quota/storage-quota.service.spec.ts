import { PayloadTooLargeException } from '@nestjs/common';
import { StorageQuotaService } from './storage-quota.service';

describe('StorageQuotaService', () => {
  const buildService = (rows: Array<{ seniorId: string; usedBytes: string }> = []) => {
    const dataSource = { query: jest.fn().mockResolvedValue(rows) };
    const config = { get: jest.fn().mockReturnValue('1GB') };
    const service = new StorageQuotaService(dataSource as never, config as never);
    return { service, dataSource };
  };

  it('sums every media table of a senior space', async () => {
    const { service, dataSource } = buildService([
      { seniorId: 'senior-id', usedBytes: '123456' },
    ]);

    const usage = await service.getUsage('senior-id');

    expect(usage).toEqual({ usedBytes: 123456, quotaBytes: 1024 * 1024 * 1024 });
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toMatch(/family_photos/);
    expect(sql).toMatch(/voice_messages/);
    expect(sql).toMatch(/prescriptions/);
    expect(params).toEqual([['senior-id']]);
  });

  it('reports zero for an empty space', async () => {
    const { service } = buildService([]);

    await expect(service.getUsage('senior-id')).resolves.toEqual({
      usedBytes: 0,
      quotaBytes: 1024 * 1024 * 1024,
    });
  });

  it('batches usage lookups without querying for an empty list', async () => {
    const { service, dataSource } = buildService([
      { seniorId: 'a', usedBytes: '10' },
      { seniorId: 'b', usedBytes: '20' },
    ]);

    await expect(service.usageForMany(['a', 'b', 'c'])).resolves.toEqual({
      a: 10,
      b: 20,
      c: 0,
    });
    expect(dataSource.query).toHaveBeenCalledTimes(1);

    await expect(service.usageForMany([])).resolves.toEqual({});
    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('lets uploads through while the incoming file still fits', async () => {
    const { service } = buildService([{ seniorId: 'senior-id', usedBytes: '1000' }]);

    await expect(service.assertFits('senior-id', 24)).resolves.toBeUndefined();
  });

  it('rejects uploads that would overflow the quota with a machine-readable 413', async () => {
    const quotaBytes = 1024 * 1024 * 1024;
    const { service } = buildService([
      { seniorId: 'senior-id', usedBytes: String(quotaBytes - 10) },
    ]);

    const failure = await service
      .assertFits('senior-id', 11)
      .then(
        () => null,
        (error: unknown) => error,
      );

    expect(failure).toBeInstanceOf(PayloadTooLargeException);
    expect((failure as PayloadTooLargeException).getResponse()).toMatchObject({
      code: 'STORAGE_QUOTA_EXCEEDED',
    });
    expect((failure as PayloadTooLargeException).getStatus()).toBe(413);
  });
});
