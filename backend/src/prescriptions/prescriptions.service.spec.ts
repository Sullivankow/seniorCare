import { BadRequestException, ForbiddenException, PayloadTooLargeException } from '@nestjs/common';
import { Role } from '../common/role.enum';
import { LinksService } from '../links/links.service';
import { PrescriptionStorageService } from './prescription-storage.service';
import { PrescriptionsService } from './prescriptions.service';

describe('PrescriptionsService.create', () => {
  const seniorId = '02d617c5-1be5-4bab-9b41-33f53ce4519a';
  const familyId = 'c84930ec-8c3a-44c8-96ca-4fd7c9f347f3';
  const file = { path: '/tmp/prescription.pdf', mimetype: 'application/pdf', size: 128 } as Express.Multer.File;
  let storage: { store: jest.Mock; remove: jest.Mock };
  let links: { assertLinked: jest.Mock };
  let repo: { create: jest.Mock; save: jest.Mock };
  let quota: { assertFits: jest.Mock };
  let service: PrescriptionsService;

  beforeEach(() => {
    storage = { store: jest.fn().mockResolvedValue(undefined), remove: jest.fn().mockResolvedValue(undefined) };
    links = { assertLinked: jest.fn().mockResolvedValue(undefined) };
    repo = { create: jest.fn((value) => value), save: jest.fn() };
    quota = { assertFits: jest.fn().mockResolvedValue(undefined) };
    service = new PrescriptionsService(
      repo as never,
      storage as unknown as PrescriptionStorageService,
      links as unknown as LinksService,
      quota as never,
    );
  });

  it('stores the file, awaits persistence, and returns the saved prescription', async () => {
    const saved = {
      id: 'prescription-id', seniorId, uploadedByFamilyId: familyId,
      title: 'Traitement quotidien', storageKey: `${seniorId}/prescription-id.pdf`,
      mimeType: 'application/pdf', fileSizeBytes: 128, renewalDate: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    repo.save.mockResolvedValue(saved);

    const result = await service.create(seniorId, familyId, file, ' Traitement quotidien ');

    expect(result).toEqual({
      id: 'prescription-id', seniorId, title: 'Traitement quotidien',
      mimeType: 'application/pdf', fileSizeBytes: 128, renewalDate: null,
      createdAt: saved.createdAt,
    });
    expect(result).not.toHaveProperty('storageKey');
    expect(result).not.toHaveProperty('uploadedByFamilyId');
    expect(links.assertLinked).toHaveBeenCalledWith(familyId, seniorId);
    expect(storage.store).toHaveBeenCalledWith(expect.any(String), expect.stringMatching(/\.pdf$/), file.mimetype, file.size);
    expect(repo.save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Traitement quotidien' }));
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('removes the uploaded file when persisting prescription metadata fails', async () => {
    const persistenceError = new Error('database unavailable');
    repo.save.mockRejectedValue(persistenceError);

    await expect(service.create(seniorId, familyId, file, 'Ordonnance'))
      .rejects.toBe(persistenceError);

    expect(storage.remove).toHaveBeenCalledWith(expect.stringMatching(/\.pdf$/));
  });

  it('checks the senior quota before storing a single byte', async () => {
    repo.save.mockResolvedValue({ id: 'prescription-id', title: 'Ordonnance' });

    await service.create(seniorId, familyId, file, 'Ordonnance');

    expect(quota.assertFits).toHaveBeenCalledWith(seniorId, 128);
    expect(storage.store).toHaveBeenCalled();
  });

  it('stores nothing when the senior space is full', async () => {
    quota.assertFits.mockRejectedValue(new PayloadTooLargeException('Espace saturé.'));

    await expect(service.create(seniorId, familyId, file, 'Ordonnance'))
      .rejects.toBeInstanceOf(PayloadTooLargeException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('does not store a file for a family member without an active link', async () => {
    links.assertLinked.mockRejectedValue(new ForbiddenException());

    await expect(service.create(seniorId, familyId, file, 'Ordonnance'))
      .rejects.toBeInstanceOf(ForbiddenException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('derives the storage extension from a MIME whitelist', async () => {
    repo.save.mockResolvedValue({ id: 'prescription-id', title: 'Ordonnance' });
    const png = { path: '/tmp/prescription.png', mimetype: 'image/png', size: 64 } as Express.Multer.File;

    await service.create(seniorId, familyId, png, 'Ordonnance');

    expect(storage.store).toHaveBeenCalledWith(expect.any(String), expect.stringMatching(/\.png$/), png.mimetype, png.size);
  });

  it('rejects MIME types outside the document whitelist', async () => {
    const exotic = { path: '/tmp/x', mimetype: 'application/x-shockwave-flash', size: 64 } as Express.Multer.File;

    await expect(service.create(seniorId, familyId, exotic, 'Ordonnance'))
      .rejects.toBeInstanceOf(BadRequestException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('PrescriptionsService.list', () => {
  const seniorId = '02d617c5-1be5-4bab-9b41-33f53ce4519a';

  it('strips internal fields from listed documents', async () => {
    const repoWithFind = {
      find: jest.fn().mockResolvedValue([{
        id: 'p1', seniorId, uploadedByFamilyId: 'family-id', title: 'T',
        storageKey: 'k', mimeType: 'application/pdf', fileSizeBytes: 1,
        renewalDate: null, createdAt: new Date(),
      }]),
    };
    const service = new PrescriptionsService(
      repoWithFind as never,
      {} as never,
      { assertLinked: jest.fn() } as unknown as LinksService,
      { assertFits: jest.fn() } as never,
    );

    const items = await service.list(seniorId, { id: seniorId, role: Role.SENIOR } as never);

    expect(items).toHaveLength(1);
    expect(items[0]).not.toHaveProperty('storageKey');
    expect(items[0]).not.toHaveProperty('uploadedByFamilyId');
  });
});
