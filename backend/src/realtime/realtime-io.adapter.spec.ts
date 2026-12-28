import { Logger } from '@nestjs/common';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { RealtimeIoAdapter } from './realtime-io.adapter';

jest.mock('redis', () => ({ createClient: jest.fn() }));
jest.mock('@socket.io/redis-adapter', () => ({ createAdapter: jest.fn(() => ({ name: 'redis-adapter' })) }));

describe('RealtimeIoAdapter', () => {
  const mockCreateClient = createClient as unknown as jest.Mock;
  const mockCreateAdapter = createAdapter as unknown as jest.Mock;
  const configOf = (redisUrl?: string) => ({
    get: jest.fn((key: string) => (key === 'REDIS_URL' ? redisUrl : undefined)),
  });
  const adapterOf = (redisUrl?: string) =>
    new RealtimeIoAdapter({} as never, configOf(redisUrl) as never);
  const redisClient = () => ({
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue('OK'),
    on: jest.fn(),
    duplicate: jest.fn(),
  });
  const logSpy = () => jest.spyOn(Logger.prototype, 'log').mockImplementation();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stays in memory mode without REDIS_URL', async () => {
    const log = logSpy();
    const adapter = adapterOf();

    await adapter.connect();

    expect(adapter.getMode()).toBe('memory');
    expect(mockCreateClient).not.toHaveBeenCalled();
    const server = { adapter: jest.fn() };
    adapter.attachAdapter(server);
    expect(server.adapter).not.toHaveBeenCalled();
    expect(mockCreateAdapter).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('connects pub/sub clients and attaches the Redis adapter', async () => {
    const log = logSpy();
    const pub = redisClient();
    const sub = redisClient();
    pub.duplicate.mockReturnValue(sub);
    mockCreateClient.mockReturnValue(pub);
    const adapter = adapterOf('redis://:secret@localhost:6379');

    await adapter.connect();

    expect(adapter.getMode()).toBe('redis');
    expect(mockCreateClient).toHaveBeenCalledWith({ url: 'redis://:secret@localhost:6379' });
    expect(pub.connect).toHaveBeenCalled();
    expect(sub.connect).toHaveBeenCalled();
    expect(pub.on).toHaveBeenCalledWith('error', expect.any(Function));
    const server = { adapter: jest.fn() };
    adapter.attachAdapter(server);
    expect(mockCreateAdapter).toHaveBeenCalledWith(pub, sub);
    expect(server.adapter).toHaveBeenCalled();
    // Le mot de passe Redis ne doit jamais apparaître dans les logs.
    expect(log.mock.calls.flat().join(' ')).not.toContain('secret');
    log.mockRestore();
  });

  it('fails loudly when Redis is unreachable and cleans up', async () => {
    const pub = redisClient();
    const sub = redisClient();
    pub.duplicate.mockReturnValue(sub);
    pub.connect.mockRejectedValue(new Error('ECONNREFUSED'));
    mockCreateClient.mockReturnValue(pub);
    const adapter = adapterOf('redis://localhost:6379');

    await expect(adapter.connect(50)).rejects.toThrow('Redis injoignable');

    expect(adapter.getMode()).toBe('memory');
    expect(pub.disconnect).toHaveBeenCalled();
    expect(sub.disconnect).toHaveBeenCalled();
  });

  it('times out instead of hanging forever', async () => {
    const pub = redisClient();
    const sub = redisClient();
    pub.connect.mockReturnValue(new Promise(() => undefined));
    sub.connect.mockReturnValue(new Promise(() => undefined));
    pub.duplicate.mockReturnValue(sub);
    mockCreateClient.mockReturnValue(pub);
    const adapter = adapterOf('redis://localhost:6379');

    await expect(adapter.connect(20)).rejects.toThrow('Redis injoignable');
  });

  it('quits clients on close', async () => {
    const log = logSpy();
    const pub = redisClient();
    const sub = redisClient();
    pub.duplicate.mockReturnValue(sub);
    mockCreateClient.mockReturnValue(pub);
    const adapter = adapterOf('redis://localhost:6379');
    await adapter.connect();
    const server = { adapter: jest.fn(), close: jest.fn((done: () => void) => done()) };

    await adapter.close(server as never);

    expect(pub.quit).toHaveBeenCalled();
    expect(sub.quit).toHaveBeenCalled();
    expect(adapter.getMode()).toBe('memory');
    log.mockRestore();
  });
});
