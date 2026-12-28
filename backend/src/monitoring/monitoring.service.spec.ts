import { Logger } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';

describe('MonitoringService', () => {
  const event = () => ({
    source: 'backend' as const,
    level: 'error' as const,
    kind: 'http.500',
    message: 'Explosion pour user@example.com, token=abc123',
  });

  it('persists sanitized events and prunes beyond retention', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = new MonitoringService({ query } as never);

    await service.capture(event());

    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO monitoring_events'),
      expect.arrayContaining(['backend', 'error', 'http.500']),
    );
    const storedMessage = query.mock.calls[0][1][3] as string;
    expect(storedMessage).toContain('[e-mail masqué]');
    expect(storedMessage).toContain('token=[masqué]');
    expect(storedMessage).not.toContain('user@example.com');
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('DELETE FROM monitoring_events'), [1000]);
  });

  it('stays best-effort when the monitoring table is unavailable', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const query = jest.fn().mockRejectedValue(new Error('relation "monitoring_events" does not exist'));
    const service = new MonitoringService({ query } as never);

    await expect(service.capture(event())).resolves.toBeUndefined();
    await expect(service.recent()).resolves.toEqual([]);
    await expect(service.errorSummary()).resolves.toEqual({ last15Min: 0, last24h: 0, lastAt: null, lastMessage: null });

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('clamps the recent-events limit', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = new MonitoringService({ query } as never);

    await service.recent(500);
    await service.recent(0);

    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('FROM monitoring_events'), [200]);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('FROM monitoring_events'), [50]);
  });

  it('summarizes recent errors for the admin health page', async () => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ last15Min: 2, last24h: 9, lastAt: new Date('2026-12-28T10:00:00.000Z') }])
      .mockResolvedValueOnce([{ message: 'Dernier boom' }]);
    const service = new MonitoringService({ query } as never);

    await expect(service.errorSummary()).resolves.toEqual({
      last15Min: 2,
      last24h: 9,
      lastAt: '2026-12-28T10:00:00.000Z',
      lastMessage: 'Dernier boom',
    });
  });
});
