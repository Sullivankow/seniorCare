import { PayloadTooLargeException } from '@nestjs/common';
import { VoiceMessagesService } from './voice-messages.service';

describe('VoiceMessagesService.create', () => {
  const seniorId = 'senior-id';
  const file = { path: '/tmp/audio.m4a', mimetype: 'audio/mp4', size: 128 } as Express.Multer.File;
  let repo: { create: jest.Mock; save: jest.Mock };
  let storage: { store: jest.Mock; remove: jest.Mock };
  let quota: { assertFits: jest.Mock };
  let service: VoiceMessagesService;

  beforeEach(() => {
    repo = { create: jest.fn((value) => value), save: jest.fn() };
    storage = { store: jest.fn().mockResolvedValue(undefined), remove: jest.fn().mockResolvedValue(undefined) };
    quota = { assertFits: jest.fn().mockResolvedValue(undefined) };
    service = new VoiceMessagesService(
      repo as never,
      storage as never,
      { assertLinked: jest.fn() } as never,
      { emitToSenior: jest.fn() } as never,
      quota as never,
    );
  });

  it('checks the senior quota before writing any byte', async () => {
    repo.save.mockResolvedValue({ id: 'voice-id', seniorId, fileSizeBytes: 128 });

    await service.create(seniorId, file, { durationSeconds: 12 });

    expect(quota.assertFits).toHaveBeenCalledWith(seniorId, 128);
    expect(storage.store).toHaveBeenCalled();
  });

  it('stores nothing when the senior space is full', async () => {
    quota.assertFits.mockRejectedValue(new PayloadTooLargeException('Espace saturé.'));

    await expect(service.create(seniorId, file, { durationSeconds: 12 }))
      .rejects.toBeInstanceOf(PayloadTooLargeException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });
});
