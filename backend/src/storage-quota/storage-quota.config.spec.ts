import {
  DEFAULT_SENIOR_STORAGE_QUOTA_BYTES,
  formatBytesFr,
  parseBytes,
  resolveStorageQuotaBytes,
} from './storage-quota.config';

describe('parseBytes', () => {
  it.each([
    ['1024', 1024],
    ['512MB', 512 * 1024 * 1024],
    ['1GB', 1024 * 1024 * 1024],
    ['2gb', 2 * 1024 * 1024 * 1024],
    ['256 KB', 256 * 1024],
  ])('parses %s', (value, expected) => {
    expect(parseBytes(value)).toBe(expected);
  });

  it.each(['', 'abc', '-5MB', '1.5GB', '10XB', 'MB'])(
    'rejects %s instead of guessing a quota',
    (value) => {
      expect(() => parseBytes(value)).toThrow(/Quota invalide/);
    },
  );
});

describe('resolveStorageQuotaBytes', () => {
  const configWith = (values: Record<string, string | undefined>) => ({
    get: jest.fn((key: string) => values[key]),
  });

  it('defaults to 1 GiB per senior space', () => {
    expect(resolveStorageQuotaBytes(configWith({}))).toBe(
      DEFAULT_SENIOR_STORAGE_QUOTA_BYTES,
    );
    expect(DEFAULT_SENIOR_STORAGE_QUOTA_BYTES).toBe(1024 * 1024 * 1024);
  });

  it('honours an explicit quota', () => {
    expect(
      resolveStorageQuotaBytes(
        configWith({ SENIOR_STORAGE_QUOTA_BYTES: '512MB' }),
      ),
    ).toBe(512 * 1024 * 1024);
  });

  it('fails fast on an invalid quota', () => {
    expect(() =>
      resolveStorageQuotaBytes(
        configWith({ SENIOR_STORAGE_QUOTA_BYTES: 'beaucoup' }),
      ),
    ).toThrow(/Quota invalide/);
  });
});

describe('formatBytesFr', () => {
  it('renders French units for quota messages', () => {
    expect(formatBytesFr(512)).toBe('512 o');
    expect(formatBytesFr(1536)).toBe('1,5 ko');
    expect(formatBytesFr(850 * 1024 * 1024)).toBe('850 Mo');
    expect(formatBytesFr(1024 * 1024 * 1024)).toBe('1 Go');
  });
});
