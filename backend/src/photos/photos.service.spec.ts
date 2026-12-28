import { ForbiddenException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { Role } from '../common/role.enum';
import { RealtimeEvents } from '../realtime/realtime.events';
import { PhotosService } from './photos.service';

describe('PhotosService', () => {
  const seniorId = 'senior-id';
  const familyId = 'family-id';
  const file = { path: '/tmp/photo.jpg', mimetype: 'image/jpeg', size: 456 } as Express.Multer.File;
  let repo: { create: jest.Mock; save: jest.Mock; find: jest.Mock; findOne: jest.Mock; delete: jest.Mock };
  let storage: { store: jest.Mock; remove: jest.Mock; open: jest.Mock };
  let links: { assertLinked: jest.Mock };
  let users: { findById: jest.Mock };
  let realtime: { emitToSenior: jest.Mock };
  let notifications: { notifyPhotoReceived: jest.Mock };
  let quota: { assertFits: jest.Mock };
  let service: PhotosService;

  const storedPhoto = (overrides = {}) => ({
    id: 'photo-id',
    seniorId,
    uploadedByFamilyId: familyId,
    senderName: 'Paul Dupont',
    storageKey: `${seniorId}/photo-id.jpg`,
    mimeType: 'image/jpeg',
    fileSizeBytes: 456,
    caption: 'On pense à toi',
    memoryDate: null,
    surpriseDate: null,
    likedAt: null,
    createdAt: new Date('2026-12-28T10:00:00.000Z'),
    ...overrides,
  });

  beforeEach(() => {
    repo = {
      create: jest.fn((value) => value),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
    };
    storage = { store: jest.fn().mockResolvedValue(undefined), remove: jest.fn().mockResolvedValue(undefined), open: jest.fn() };
    links = { assertLinked: jest.fn().mockResolvedValue(undefined) };
    users = { findById: jest.fn().mockResolvedValue({ fullName: 'Paul Dupont' }) };
    realtime = { emitToSenior: jest.fn() };
    notifications = { notifyPhotoReceived: jest.fn() };
    quota = { assertFits: jest.fn().mockResolvedValue(undefined) };
    service = new PhotosService(
      repo as never, storage as never, links as never, users as never, realtime as never, notifications as never, quota as never,
    );
  });

  it('stores the upload, broadcasts it and notifies the senior', async () => {
    repo.save.mockResolvedValue(storedPhoto());

    const result = await service.create(seniorId, familyId, file, { caption: '  On pense à toi ' });

    expect(links.assertLinked).toHaveBeenCalledWith(familyId, seniorId);
    expect(storage.store).toHaveBeenCalledWith(
      '/tmp/photo.jpg', expect.stringMatching(new RegExp(`^${seniorId}/.+\\.jpg$`)), 'image/jpeg', 456,
    );
    expect(result).toMatchObject({ seniorId, senderName: 'Paul Dupont', caption: 'On pense à toi' });
    expect(result).not.toHaveProperty('storageKey');
    expect(result).not.toHaveProperty('uploadedByFamilyId');
    expect(realtime.emitToSenior).toHaveBeenCalledWith(seniorId, RealtimeEvents.PHOTO_CREATED, result);
    expect(notifications.notifyPhotoReceived).toHaveBeenCalledWith(seniorId, 'Paul Dupont');
  });

  it('removes the stored file when metadata persistence fails', async () => {
    repo.save.mockRejectedValue(new Error('insert failed'));

    await expect(service.create(seniorId, familyId, file, {})).rejects.toThrow('insert failed');

    expect(storage.remove).toHaveBeenCalledWith(expect.stringContaining(`${seniorId}/`));
    expect(realtime.emitToSenior).not.toHaveBeenCalled();
  });

  it('checks the senior quota before storing a single byte', async () => {
    repo.save.mockResolvedValue(storedPhoto());

    await service.create(seniorId, familyId, file, {});

    expect(quota.assertFits).toHaveBeenCalledWith(seniorId, 456);
    expect(storage.store).toHaveBeenCalled();
  });

  it('stores nothing when the senior space is full', async () => {
    quota.assertFits.mockRejectedValue(new PayloadTooLargeException('Espace saturé.'));

    await expect(service.create(seniorId, familyId, file, {}))
      .rejects.toBeInstanceOf(PayloadTooLargeException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('refuses uploads from unknown family accounts', async () => {
    users.findById.mockResolvedValue(null);

    await expect(service.create(seniorId, familyId, file, {})).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.store).not.toHaveBeenCalled();
  });

  it('deletes own photos and broadcasts a single event', async () => {
    repo.find.mockResolvedValue([storedPhoto({ id: 'photo-1' }), storedPhoto({ id: 'photo-2' })]);

    const result = await service.deleteForFamily(seniorId, familyId, ['photo-1', 'photo-2', 'photo-1']);

    expect(storage.remove).toHaveBeenCalledTimes(2);
    expect(repo.delete).toHaveBeenCalled();
    expect(realtime.emitToSenior).toHaveBeenCalledWith(seniorId, RealtimeEvents.PHOTO_DELETED, {
      photoIds: ['photo-1', 'photo-2'],
      seniorId,
    });
    expect(result).toEqual({ deletedPhotoIds: ['photo-1', 'photo-2'] });
  });

  it('refuses the whole deletion when a photo belongs to another sender', async () => {
    repo.find.mockResolvedValue([storedPhoto({ id: 'photo-1' })]);

    await expect(service.deleteForFamily(seniorId, familyId, ['photo-1', 'photo-2']))
      .rejects.toBeInstanceOf(ForbiddenException);

    expect(storage.remove).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('lets the senior open their own photo but not another senior’s', async () => {
    repo.findOne.mockResolvedValue(storedPhoto());
    storage.open.mockResolvedValue('stream');

    const senior = { id: seniorId, role: Role.SENIOR } as never;
    await expect(service.openForUser('photo-id', senior)).resolves.toMatchObject({
      photo: expect.objectContaining({ id: 'photo-id' }),
      stream: 'stream',
    });

    const stranger = { id: 'other-senior', role: Role.SENIOR } as never;
    await expect(service.openForUser('photo-id', stranger)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
