import { ForbiddenException } from '@nestjs/common';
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
  let service: PrescriptionsService;

  beforeEach(() => {
    storage = { store: jest.fn().mockResolvedValue(undefined), remove: jest.fn().mockResolvedValue(undefined) };
    links = { assertLinked: jest.fn().mockResolvedValue(undefined) };
    repo = { create: jest.fn((value) => value), save: jest.fn() };
    service = new PrescriptionsService(
      repo as never,
      storage as unknown as PrescriptionStorageService,
      links as unknown as LinksService,
    );
  });

  it('stores the file, awaits persistence, and returns the saved prescription', async () => {
    const saved = { id: 'prescription-id', title: 'Traitement quotidien' };
    repo.save.mockResolvedValue(saved);

    await expect(service.create(seniorId, familyId, file, ' Traitement quotidien ')).resolves.toBe(saved);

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

  it('does not store a file for a family member without an active link', async () => {
    links.assertLinked.mockRejectedValue(new ForbiddenException());

    await expect(service.create(seniorId, familyId, file, 'Ordonnance'))
      .rejects.toBeInstanceOf(ForbiddenException);

    expect(storage.store).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });
});
