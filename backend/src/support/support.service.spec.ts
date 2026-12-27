import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SupportService } from './support.service';

describe('SupportService guards', () => {
  const buildService = () => {
    const tickets = { create: jest.fn(), save: jest.fn(), find: jest.fn(), findOneBy: jest.fn() };
    const users = { findOneBy: jest.fn(), find: jest.fn() };
    const audit = { record: jest.fn() };
    const service = new SupportService(tickets as never, users as never, audit as never);
    return { service, tickets, users };
  };

  it('rejects unknown ticket statuses before querying', async () => {
    const { service, tickets } = buildService();

    await expect(service.listAdmin('BOGUS')).rejects.toBeInstanceOf(BadRequestException);

    expect(tickets.find).not.toHaveBeenCalled();
  });

  it('lists tickets for known statuses', async () => {
    const { service, tickets, users } = buildService();
    tickets.find.mockResolvedValue([]);
    users.find.mockResolvedValue([]);

    await expect(service.listAdmin('OPEN')).resolves.toEqual([]);
    await expect(service.listAdmin('ALL')).resolves.toEqual([]);
    await expect(service.listAdmin(undefined)).resolves.toEqual([]);

    expect(tickets.find).toHaveBeenCalledTimes(3);
  });

  it('caps messages per ticket on member replies', async () => {
    const { service, tickets } = buildService();
    tickets.findOneBy.mockResolvedValue({
      id: 't', creatorId: 'u', status: 'OPEN', messages: new Array(200).fill({}),
    });

    await expect(service.replyMine({ id: 'u' } as never, 't', 'hello'))
      .rejects.toBeInstanceOf(BadRequestException);

    expect(tickets.save).not.toHaveBeenCalled();
  });

  it('maps a deleted account to 404 instead of a database error', async () => {
    const { service, users } = buildService();
    users.findOneBy.mockResolvedValue(null);

    await expect(service.create(
      { id: 'u' } as never,
      { subject: 's', category: 'BUG', priority: 'NORMAL', message: 'm' } as never,
    )).rejects.toBeInstanceOf(NotFoundException);
  });
});
