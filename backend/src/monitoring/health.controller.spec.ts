import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = (query: jest.Mock) =>
    new HealthController(
      { query } as never,
      { get: jest.fn().mockReturnValue('9.9.9-test') } as never,
    );

  it('exposes a liveness probe without touching the database', () => {
    const query = jest.fn();
    const body = controller(query).liveness();

    expect(body).toMatchObject({ status: 'ok', service: 'izivey-api', version: '9.9.9-test' });
    expect(body.uptimeSeconds).toEqual(expect.any(Number));
    expect(body.checkedAt).toEqual(expect.any(String));
    expect(query).not.toHaveBeenCalled();
  });

  it('reports ready when PostgreSQL answers', async () => {
    const body = await controller(jest.fn().mockResolvedValue([])).readiness();

    expect(body).toMatchObject({ status: 'ready', service: 'izivey-api' });
    expect(body.databaseResponseTimeMs).toEqual(expect.any(Number));
  });

  it('answers 503 when PostgreSQL is down', async () => {
    const query = jest.fn().mockRejectedValue(new Error('connect ECONNREFUSED'));

    await expect(controller(query).readiness()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
