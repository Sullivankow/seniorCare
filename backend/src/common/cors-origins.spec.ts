import { resolveCorsOrigin } from './cors-origins';

describe('resolveCorsOrigin', () => {
  it('returns the configured origins exactly', () => {
    expect(resolveCorsOrigin('https://app.izivey.fr, https://admin.izivey.fr ', undefined))
      .toEqual(['https://app.izivey.fr', 'https://admin.izivey.fr']);
  });

  it('blocks web origins in production without configuration', () => {
    expect(resolveCorsOrigin(undefined, 'production')).toBe(false);
    expect(resolveCorsOrigin('  ', 'production')).toBe(false);
  });

  it('opens web origins in development without configuration', () => {
    expect(resolveCorsOrigin(undefined, 'development')).toBe(true);
    expect(resolveCorsOrigin(undefined, undefined)).toBe(true);
  });
});
