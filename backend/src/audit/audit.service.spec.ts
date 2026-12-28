import { Logger } from '@nestjs/common';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  const entry = () => ({
    actorId: 'actor-id',
    action: 'LOGIN',
    category: 'Accès',
    description: 'Connexion.',
  });

  it('persists entries without failing the caller', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = new AuditService({ query } as never);

    await expect(service.record(entry())).resolves.toBeUndefined();

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO audit_events'),
      expect.any(Array),
    );
  });

  it('purges entries older than the 12-month retention on each write', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = new AuditService({ query } as never);

    await service.record(entry());

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('DELETE FROM audit_events'),
      [12],
    );
  });

  it('stays best-effort when the audit table is unavailable', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const query = jest.fn().mockRejectedValue(new Error('relation "audit_events" does not exist'));
    const service = new AuditService({ query } as never);

    await expect(service.record(entry())).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('LOGIN'), expect.anything());
    warn.mockRestore();
  });

  it('escapes LIKE wildcards in search terms', async () => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ total: 0 }])
      .mockResolvedValueOnce([]);
    const service = new AuditService({ query } as never);

    await service.search('100%_x');

    // Le tableau reçoit limit/offset après l'appel : on contrôle le terme seul.
    expect(query.mock.calls[0][0]).toContain('ESCAPE');
    expect(query.mock.calls[0][1][0]).toBe('%100\\%\\_x%');
  });
});
