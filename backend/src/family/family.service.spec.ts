import { ConflictException, ForbiddenException } from '@nestjs/common';
import { FamilyService } from './family.service';
import { DailyItemType } from '../daily-planner/daily-item.entity';

/** Enforcement des plafonds Essentiel / Famille / Famille Plus côté serveur. */
describe('FamilyService plan enforcement', () => {
  const buildService = () => {
    const links = {
      linkByInviteCode: jest.fn(),
      getSeniorIdsForFamily: jest.fn(),
      assertLinked: jest.fn(),
      assertNotLinkedByInviteCode: jest.fn(),
    };
    const users = { findByIds: jest.fn() };
    const checkins = {
      findHistory: jest.fn(),
      findLastForSeniors: jest.fn(),
      findForSeniorsBetween: jest.fn(),
    };
    const alerts = { findActiveForSeniors: jest.fn(), withHandlerNames: jest.fn() };
    const realtime = { subscribeFamilyToSenior: jest.fn() };
    const dailyPlanner = { getSummaries: jest.fn() };
    const service = new FamilyService(
      links as never, users as never, checkins as never,
      alerts as never, realtime as never, dailyPlanner as never,
    );
    return { service, links, users, checkins, alerts, realtime, dailyPlanner };
  };

  describe('linkSenior', () => {
    it('lets an Essentiel account follow its first senior', async () => {
      const { service, links, realtime } = buildService();
      links.getSeniorIdsForFamily.mockResolvedValue([]);
      links.linkByInviteCode.mockResolvedValue({ id: 'senior-1', fullName: 'Jeanne' });

      await expect(service.linkSenior('family-1', 'ABC123', 'ESSENTIEL'))
        .resolves.toEqual({ id: 'senior-1', fullName: 'Jeanne' });

      expect(links.linkByInviteCode).toHaveBeenCalledWith('family-1', 'ABC123');
      expect(realtime.subscribeFamilyToSenior).toHaveBeenCalledWith('family-1', 'senior-1');
    });

    it.each([
      ['ESSENTIEL', ['senior-1'], '1 proche'],
      ['FAMILLE', ['senior-1', 'senior-2', 'senior-3'], '3 proches'],
    ] as const)('blocks a %s account beyond %s with an upgrade code', async (plan, seniorIds, expectedCount) => {
      const { service, links } = buildService();
      links.getSeniorIdsForFamily.mockResolvedValue([...seniorIds]);

      const error = await service.linkSenior('family-1', 'ABC123', plan).catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({ code: 'PLAN_LIMIT_REACHED' });
      expect((error as ForbiddenException).message).toContain(expectedCount);
      expect(links.linkByInviteCode).not.toHaveBeenCalled();
    });

    it('reports an already followed senior even at the cap', async () => {
      const { service, links } = buildService();
      links.getSeniorIdsForFamily.mockResolvedValue(['senior-1']);
      links.assertNotLinkedByInviteCode.mockRejectedValue(new ConflictException('Vous suivez déjà cette personne.'));

      const error = await service.linkSenior('family-1', 'ABC123', 'ESSENTIEL').catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(ConflictException);
      expect(links.linkByInviteCode).not.toHaveBeenCalled();
    });

    it('never caps Famille Plus accounts', async () => {
      const { service, links } = buildService();
      links.getSeniorIdsForFamily.mockResolvedValue(Array.from({ length: 10 }, (_, i) => `senior-${i}`));
      links.linkByInviteCode.mockResolvedValue({ id: 'senior-new', fullName: 'Paul' });

      await expect(service.linkSenior('family-1', 'ABC123', 'FAMILLE_PLUS')).resolves.toBeDefined();
      expect(links.linkByInviteCode).toHaveBeenCalled();
    });
  });

  describe('listSummaries', () => {
    const seedDashboard = (harness: ReturnType<typeof buildService>) => {
      harness.links.getSeniorIdsForFamily.mockResolvedValue(['senior-1']);
      harness.alerts.findActiveForSeniors.mockResolvedValue([]);
      harness.alerts.withHandlerNames.mockResolvedValue([]);
      harness.users.findByIds.mockResolvedValue([{ id: 'senior-1', fullName: 'Jeanne', phone: null, profilePhotoUpdatedAt: null }]);
      harness.checkins.findLastForSeniors.mockResolvedValue([]);
      harness.checkins.findForSeniorsBetween.mockResolvedValue([]);
      harness.dailyPlanner.getSummaries.mockResolvedValue([
        { seniorId: 'senior-1', type: DailyItemType.TASK },
        { seniorId: 'senior-1', type: DailyItemType.APPOINTMENT },
      ]);
    };

    it('strips the agenda for Essentiel without querying it', async () => {
      const harness = buildService();
      seedDashboard(harness);

      const [summary] = await harness.service.listSummaries('family-1', 'ESSENTIEL');

      expect(harness.dailyPlanner.getSummaries).not.toHaveBeenCalled();
      expect(summary.tasksToday).toEqual([]);
      expect(summary.upcomingAppointments).toEqual([]);
      expect(summary.senior.fullName).toBe('Jeanne');
    });

    it('includes the agenda from the Famille plan up', async () => {
      for (const plan of ['FAMILLE', 'FAMILLE_PLUS'] as const) {
        const harness = buildService();
        seedDashboard(harness);

        const [summary] = await harness.service.listSummaries('family-1', plan);

        expect(harness.dailyPlanner.getSummaries).toHaveBeenCalledTimes(1);
        expect(summary.tasksToday).toHaveLength(1);
        expect(summary.upcomingAppointments).toHaveLength(1);
      }
    });
  });

  describe('getCheckins', () => {
    it('bounds Essentiel history to 7 days', async () => {
      const { service, links, checkins } = buildService();
      checkins.findHistory.mockResolvedValue([]);
      const before = Date.now();

      await service.getCheckins('family-1', 'senior-1', 0, 50, 'ESSENTIEL');

      expect(links.assertLinked).toHaveBeenCalledWith('family-1', 'senior-1');
      const since: Date = checkins.findHistory.mock.calls[0][3];
      expect(since.getTime()).toBeGreaterThanOrEqual(before - 7 * 24 * 60 * 60 * 1000 - 5_000);
      expect(since.getTime()).toBeLessThanOrEqual(Date.now() - 7 * 24 * 60 * 60 * 1000 + 5_000);
    });

    it('leaves Famille Plus history unbounded', async () => {
      const { service, checkins } = buildService();
      checkins.findHistory.mockResolvedValue([]);

      await service.getCheckins('family-1', 'senior-1', 0, 50, 'FAMILLE_PLUS');

      expect(checkins.findHistory).toHaveBeenCalledWith('senior-1', 50, 0, undefined);
    });

    it('defaults to the free bound when no plan is given', async () => {
      const { service, checkins } = buildService();
      checkins.findHistory.mockResolvedValue([]);

      await service.getCheckins('family-1', 'senior-1');

      const since: Date | undefined = checkins.findHistory.mock.calls[0][3];
      expect(since).toBeInstanceOf(Date);
    });
  });
});
