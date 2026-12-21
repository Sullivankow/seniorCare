import { detectFileKind } from './file-signatures';

function head(bytes: readonly number[]): Buffer {
  return Buffer.from(bytes);
}

function ascii(text: string): number[] {
  return [...text].map((char) => char.charCodeAt(0));
}

describe('detectFileKind', () => {
  it.each([
    ['jpeg', [0xff, 0xd8, 0xff, 0xe0, ...ascii('JFIF')]],
    ['png', [0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a]],
    ['webp', [...ascii('RIFF'), 0x10, 0x00, 0x00, 0x00, ...ascii('WEBP')]],
    ['pdf', [...ascii('%PDF-1.7'), 0x0a]],
    ['pdf', [...ascii('%PDF-2.0'), 0x0a]],
    ['mp4', [0x00, 0x00, 0x00, 0x18, ...ascii('ftypM4A ')]], // .m4a (vocal Expo)
    ['mp4', [0x00, 0x00, 0x00, 0x20, ...ascii('ftypisom')]], // .mp4 générique
    ['webm', [0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]],
    ['aac', [0xff, 0xf1, 0x50, 0x80]], // ADTS MPEG-4
    ['aac', [0xff, 0xf9, 0x50, 0x80]], // ADTS MPEG-2
  ])('detects %s from its magic bytes', (expected, bytes) => {
    expect(detectFileKind(head(bytes))).toBe(expected);
  });

  it.each([
    ['empty file', []],
    ['truncated header', [0xff, 0xd8]],
    ['ELF executable', [0x7f, ...ascii('ELF'), 0x02, 0x01, 0x01]],
    ['HTML page', [...ascii('<html>')]],
    ['plain text', [...ascii('Bonjour')]],
    ['ZIP archive', [...ascii('PK'), 0x03, 0x04]],
    ['GIF image (unsupported)', [...ascii('GIF89a')]],
    ['PDF without version', [...ascii('%PDF-\n')]],
    ['RIFF without WEBP chunk', [...ascii('RIFF'), 0x10, 0, 0, 0, ...ascii('AVI ')]],
    ['MP3 frame (unsupported)', [0xff, 0xfb, 0x90, 0x00]],
  ])('rejects %s', (_label, bytes) => {
    expect(detectFileKind(head(bytes))).toBeNull();
  });
});
