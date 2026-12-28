import { ForbiddenException } from '@nestjs/common';
import { Role } from '../common/role.enum';
import { LinksService } from '../links/links.service';
import { PhotosService } from '../photos/photos.service';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { VoiceMessagesService } from '../voice-messages/voice-messages.service';
import { DailyPlannerService } from '../daily-planner/daily-planner.service';
import { AlertsService } from '../alerts/alerts.service';
import { AlertStatus } from '../alerts/alert.entity';

const familyId = 'c84930ec-8c3a-44c8-96ca-4fd7c9f347f3';
const seniorId = '02d617c5-1be5-4bab-9b41-33f53ce4519a';

describe('authorization before sensitive senior data access', () => {
  // Keep the access check ahead of repository and storage calls to avoid leaking data or leaving files behind.
  const links = {
    assertLinked: jest.fn().mockRejectedValue(new ForbiddenException()),
  } as unknown as LinksService;

  beforeEach(() => jest.clearAllMocks());

  it('blocks family photo listing before querying the photo repository', async () => {
    const repo = { find: jest.fn() };
    const service = new PhotosService(
      repo as never,
      {} as never,
      links,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.listForFamily(seniorId, familyId)).rejects.toBeInstanceOf(ForbiddenException);
    expect(links.assertLinked).toHaveBeenCalledWith(familyId, seniorId);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('blocks prescription listing before querying the prescription repository', async () => {
    const repo = { find: jest.fn() };
    const service = new PrescriptionsService(repo as never, {} as never, links, {} as never);
    const familyUser = { id: familyId, role: Role.FAMILY } as never;

    await expect(service.list(seniorId, familyUser)).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('blocks voice-message listing before querying the voice repository', async () => {
    const repo = { find: jest.fn() };
    const service = new VoiceMessagesService(repo as never, {} as never, links, {} as never, {} as never);

    await expect(service.listForFamily(seniorId, familyId)).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('blocks family planning access before querying the daily-item repository', async () => {
    const repo = { find: jest.fn() };
    const service = new DailyPlannerService(repo as never, links, {} as never, {} as never);

    await expect(service.listForSenior(familyId, seniorId)).rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('blocks a family member from resolving an alert when the link is revoked', async () => {
    const alert = { id: '98b673c7-b263-4b61-9a9c-8aeea36537a0', seniorId, status: AlertStatus.ACTIVE };
    const repo = { findOne: jest.fn().mockResolvedValue(alert), save: jest.fn() };
    const service = new AlertsService(
      repo as never,
      {} as never,
      {} as never,
      links,
      {} as never,
      { record: jest.fn() } as never,
    );

    await expect(service.resolve(alert.id, { id: familyId, role: Role.FAMILY } as never))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
