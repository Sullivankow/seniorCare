import { NotFoundException } from '@nestjs/common';
import { CheckInStatus } from './checkin.entity';
import { CheckinsService } from './checkins.service';
import { RealtimeEvents } from '../realtime/realtime.events';

describe('CheckinsService', () => {
  const seniorId = 'senior-id';
  let repo: {
    create: jest.Mock; save: jest.Mock; findOne: jest.Mock; find: jest.Mock;
    delete: jest.Mock; createQueryBuilder: jest.Mock;
  };
  let realtime: { emitToSenior: jest.Mock };
  let users: { findById: jest.Mock };
  let service: CheckinsService;

  beforeEach(() => {
    repo = {
      create: jest.fn((value) => value),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    realtime = { emitToSenior: jest.fn() };
    users = { findById: jest.fn() };
    service = new CheckinsService(repo as never, realtime as never, users as never);
  });

  it('saves the check-in and notifies the family room', async () => {
    const saved = { id: 'checkin-id', seniorId, status: CheckInStatus.OK, note: null };
    repo.save.mockResolvedValue(saved);
    users.findById.mockResolvedValue({ fullName: 'Marie Dupont' });

    const result = await service.create(seniorId, { status: CheckInStatus.OK });

    expect(result).toBe(saved);
    expect(repo.create).toHaveBeenCalledWith({ seniorId, status: CheckInStatus.OK, note: null });
    expect(realtime.emitToSenior).toHaveBeenCalledWith(seniorId, RealtimeEvents.CHECKIN_CREATED, {
      checkIn: saved,
      seniorName: 'Marie Dupont',
    });
  });

  it('returns an empty list without querying when no senior is followed', async () => {
    await expect(service.findLastForSeniors([])).resolves.toEqual([]);
    await expect(service.findForSeniorsBetween([], new Date(), new Date())).resolves.toEqual([]);

    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('bounds history pagination for limited plans', async () => {
    repo.find.mockResolvedValue([]);
    const since = new Date('2026-12-21T00:00:00.000Z');

    await service.findHistory(seniorId, 20, 40, since);

    expect(repo.find).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ seniorId, createdAt: expect.anything() }),
      order: { createdAt: 'DESC' },
      take: 20,
      skip: 40,
    }));
  });

  it('deletes a check-in and broadcasts the deletion', async () => {
    repo.delete.mockResolvedValue({ affected: 1 });

    await service.delete(seniorId, 'checkin-id');

    expect(repo.delete).toHaveBeenCalledWith({ id: 'checkin-id', seniorId });
    expect(realtime.emitToSenior).toHaveBeenCalledWith(seniorId, RealtimeEvents.CHECKIN_DELETED, {
      checkInId: 'checkin-id',
      seniorId,
    });
  });

  it('refuses to delete a missing check-in', async () => {
    repo.delete.mockResolvedValue({ affected: 0 });

    await expect(service.delete(seniorId, 'missing-id')).rejects.toBeInstanceOf(NotFoundException);
    expect(realtime.emitToSenior).not.toHaveBeenCalled();
  });
});
