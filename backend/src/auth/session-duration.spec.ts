import { parseDurationToMs, resolveAuthDurations } from './session-duration';

describe('parseDurationToMs', () => {
  it.each([
    ['45s', 45_000],
    ['30m', 1_800_000],
    ['8h', 28_800_000],
    ['7d', 604_800_000],
  ])('parses %s', (value, expectedMs) => {
    expect(parseDurationToMs(value)).toBe(expectedMs);
  });

  it.each(['', 'abc', '10', '1w', '1.5h', '-5m', '30 minutes', 'm30'])(
    'rejects %s instead of guessing a duration',
    (value) => {
      expect(() => parseDurationToMs(value)).toThrow(/Durée invalide/);
    },
  );
});

describe('resolveAuthDurations', () => {
  const configWith = (values: Record<string, string | undefined>) => ({
    get: jest.fn((key: string) => values[key]),
  });

  it('keeps 7 days for members and 30 minutes for admins by default', () => {
    const resolved = resolveAuthDurations(configWith({}));

    expect(resolved).toEqual({
      memberExpiresIn: '7d',
      adminExpiresIn: '30m',
      memberMs: 604_800_000,
      adminMs: 1_800_000,
    });
  });

  it('honours explicit member and admin durations', () => {
    const resolved = resolveAuthDurations(
      configWith({ JWT_EXPIRES_IN: '14d', ADMIN_JWT_EXPIRES_IN: '1h' }),
    );

    expect(resolved.memberExpiresIn).toBe('14d');
    expect(resolved.adminExpiresIn).toBe('1h');
    expect(resolved.adminMs).toBe(3_600_000);
  });

  it('fails fast on an invalid duration instead of signing tokens with it', () => {
    expect(() =>
      resolveAuthDurations(configWith({ ADMIN_JWT_EXPIRES_IN: 'bientôt' })),
    ).toThrow(/Durée invalide/);
  });

  it('requires an explicit admin duration in production', () => {
    expect(() =>
      resolveAuthDurations(configWith({}), { requireExplicitAdmin: true }),
    ).toThrow(/ADMIN_JWT_EXPIRES_IN/);
  });

  it('caps the admin duration in production', () => {
    const maxAdminMs = 8 * 3_600_000;

    expect(() =>
      resolveAuthDurations(configWith({ ADMIN_JWT_EXPIRES_IN: '12h' }), {
        requireExplicitAdmin: true,
        maxAdminMs,
      }),
    ).toThrow(/dépasse le plafond/);

    expect(
      resolveAuthDurations(configWith({ ADMIN_JWT_EXPIRES_IN: '8h' }), {
        requireExplicitAdmin: true,
        maxAdminMs,
      }).adminMs,
    ).toBe(maxAdminMs);
  });
});
