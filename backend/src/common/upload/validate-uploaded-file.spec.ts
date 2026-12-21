import { BadRequestException } from '@nestjs/common';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AUDIO_FILE_KINDS, IMAGE_FILE_KINDS } from './file-kind';
import { assertUploadedFileSignature } from './validate-uploaded-file';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF = Buffer.from('%PDF-1.7\n% encodage binaire \n');
const M4A = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
const ELF = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
const REJECTED = 'Format photo non pris en charge.';

describe('assertUploadedFileSignature', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'seniorcare-upload-spec-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  async function tempUpload(name: string, content: Buffer, mimetype: string) {
    const path = join(directory, name);
    await writeFile(path, content);
    return { path, mimetype, size: content.length } as Express.Multer.File;
  }

  it('accepts content matching the declared image type', async () => {
    const file = await tempUpload('photo.jpg', JPEG, 'image/jpeg');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).resolves.toBe('jpeg');
  });

  it('accepts a voice recording with the MIME sent by the mobile app', async () => {
    const file = await tempUpload('voice-message.m4a', M4A, 'audio/mp4');

    await expect(assertUploadedFileSignature(file, AUDIO_FILE_KINDS, REJECTED)).resolves.toBe('mp4');
  });

  it('rejects an executable renamed as an image', async () => {
    const file = await tempUpload('evil.png', ELF, 'image/png');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects content whose family differs from the declared MIME', async () => {
    const file = await tempUpload('mislabeled.png', JPEG, 'image/png');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).rejects.toThrow(REJECTED);
  });

  it('rejects a valid file outside the endpoint allowlist', async () => {
    const file = await tempUpload('document.pdf', PDF, 'application/pdf');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).rejects.toThrow(REJECTED);
  });

  it('rejects empty files', async () => {
    const file = await tempUpload('empty.jpg', Buffer.alloc(0), 'image/jpeg');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).rejects.toThrow(REJECTED);
  });

  it('accepts a PNG larger than the bytes read for detection', async () => {
    const padded = Buffer.concat([PNG, Buffer.alloc(64 * 1024, 0x61)]);
    const file = await tempUpload('large.png', padded, 'image/png');

    await expect(assertUploadedFileSignature(file, IMAGE_FILE_KINDS, REJECTED)).resolves.toBe('png');
  });
});
