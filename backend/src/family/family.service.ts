import { Injectable } from "@nestjs/common";
import { LinksService } from "../links/links.service";
import { UsersService } from "../users/users.service";
import { CheckinsService } from "../checkins/checkins.service";
import { AlertsService } from "../alerts/alerts.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { DailyPlannerService } from "../daily-planner/daily-planner.service";
import { DailyItemType } from "../daily-planner/daily-item.entity";

/** Logique « tableau de bord » de l'app FAMILLE : agrège utilisateurs, pointages et alertes. */
@Injectable()
export class FamilyService {
  constructor(
    private readonly links: LinksService,
    private readonly users: UsersService,
    private readonly checkins: CheckinsService,
    private readonly alerts: AlertsService,
    private readonly realtime: RealtimeGateway,
    private readonly dailyPlanner: DailyPlannerService,
  ) {}

  /** Rattache le proche à un senior et l'abonne au flux temps réel de ce senior. */
  async linkSenior(familyId: string, inviteCode: string) {
    const senior = await this.links.linkByInviteCode(familyId, inviteCode);
    this.realtime.subscribeFamilyToSenior(familyId, senior.id);
    return { id: senior.id, fullName: senior.fullName };
  }

  async removeFamilyMember(seniorId: string, familyId: string) {
    const result = await this.links.unlinkFamilyMember(seniorId, familyId);
    this.realtime.unsubscribeFamilyFromSenior(familyId, seniorId);
    return result;
  }

  /** Une carte par senior suivi : dernier pointage, alerte active, a-t-il pointé aujourd'hui ? */
  async listSummaries(familyId: string) {
    const seniorIds = await this.links.getSeniorIdsForFamily(familyId);
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);
    const appointmentLimit = new Date(startOfDay);
    appointmentLimit.setDate(appointmentLimit.getDate() + 30);

    const [activeAlerts, seniors, lastCheckIns, dailyItems] = await Promise.all(
      [
        this.alerts.findActiveForSeniors(seniorIds),
        this.users.findByIds(seniorIds),
        this.checkins.findLastForSeniors(seniorIds),
        this.dailyPlanner.getSummaries(
          seniorIds,
          startOfDay,
          endOfDay,
          now,
          appointmentLimit,
        ),
      ],
    );
    const activeAlertsBySeniorId = new Map(
      activeAlerts.map((alert) => [alert.seniorId, alert]),
    );
    const seniorsById = new Map(seniors.map((senior) => [senior.id, senior]));
    const lastCheckInsBySeniorId = new Map(
      lastCheckIns.map((checkIn) => [checkIn.seniorId, checkIn]),
    );

    const dailyItemsBySeniorId = new Map<string, typeof dailyItems>();
    dailyItems.forEach((item) => {
      const current = dailyItemsBySeniorId.get(item.seniorId) ?? [];
      current.push(item);
      dailyItemsBySeniorId.set(item.seniorId, current);
    });

    return seniorIds.map((seniorId) => {
      const senior = seniorsById.get(seniorId);
      const lastCheckIn = lastCheckInsBySeniorId.get(seniorId);
      return {
        senior: { id: seniorId, fullName: senior?.fullName ?? "Inconnu" },
        lastCheckIn: lastCheckIn ?? null,
        activeAlert: activeAlertsBySeniorId.get(seniorId) ?? null,
        checkedInToday: Boolean(
          lastCheckIn && lastCheckIn.createdAt >= startOfDay,
        ),
        tasksToday: (dailyItemsBySeniorId.get(seniorId) ?? []).filter(
          (item) => item.type === DailyItemType.TASK,
        ),
        upcomingAppointments: (dailyItemsBySeniorId.get(seniorId) ?? []).filter(
          (item) => item.type === DailyItemType.APPOINTMENT,
        ),
      };
    });
  }

  async getCheckins(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.checkins.findHistory(seniorId);
  }

  /** Vérifie le lien familial avant de déléguer la suppression du pointage. */
  async deleteCheckIn(familyId: string, seniorId: string, checkInId: string) {
    await this.links.assertLinked(familyId, seniorId);
    await this.checkins.delete(seniorId, checkInId);
  }

  async getAlerts(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.alerts.findHistory(seniorId);
  }

  /** Filtre côté base sur les seuls seniors liés, sans requête par senior. */
  async getArchivedAlerts(familyId: string) {
    const seniorIds = await this.links.getSeniorIdsForFamily(familyId);
    const [alerts, seniors] = await Promise.all([
      this.alerts.findResolvedForSeniors(seniorIds),
      this.users.findByIds(seniorIds),
    ]);
    const seniorNames = new Map(
      seniors.map((senior) => [senior.id, senior.fullName]),
    );
    return alerts.map((alert) => ({
      ...alert,
      senior: {
        id: alert.seniorId,
        fullName: seniorNames.get(alert.seniorId) ?? "Inconnu",
      },
    }));
  }

  /** Une urgence ne peut être supprimée que par un proche qui suit le senior concerné. */
  async deleteArchivedAlert(
    familyId: string,
    seniorId: string,
    alertId: string,
  ) {
    await this.links.assertLinked(familyId, seniorId);
    return this.alerts.deleteResolved(seniorId, alertId);
  }
}
