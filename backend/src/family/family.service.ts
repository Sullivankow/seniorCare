import { ForbiddenException, Injectable } from "@nestjs/common";
import { LinksService } from "../links/links.service";
import { UsersService } from "../users/users.service";
import { CheckinsService } from "../checkins/checkins.service";
import { AlertsService } from "../alerts/alerts.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { DailyPlannerService } from "../daily-planner/daily-planner.service";
import { DailyItemType } from "../daily-planner/daily-item.entity";
import { canLinkSenior, historySince, planAtLeast, planLimits, type SubscriptionPlan } from "../common/subscription-plans";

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

  /**
   * Rattache le proche à un senior et l'abonne au flux temps réel de ce senior.
   * Le nombre de proches suivis est plafonné par la formule (voir PLAN_CATALOG).
   */
  async linkSenior(familyId: string, inviteCode: string, plan: SubscriptionPlan) {
    await this.links.assertNotLinkedByInviteCode(familyId, inviteCode);
    const currentCount = (await this.links.getSeniorIdsForFamily(familyId)).length;
    if (!canLinkSenior(plan, currentCount)) {
      const max = planLimits(plan).maxSeniors;
      throw new ForbiddenException({
        code: "PLAN_LIMIT_REACHED",
        message: `Votre formule permet de suivre ${max} proche${max && max > 1 ? "s" : ""}. Passez à une formule supérieure pour en suivre davantage.`,
      });
    }
    const senior = await this.links.linkByInviteCode(familyId, inviteCode);
    this.realtime.subscribeFamilyToSenior(familyId, senior.id);
    return { id: senior.id, fullName: senior.fullName };
  }

  async removeFamilyMember(seniorId: string, familyId: string) {
    const result = await this.links.unlinkFamilyMember(seniorId, familyId);
    this.realtime.unsubscribeFamilyFromSenior(familyId, seniorId);
    return result;
  }

  /**
   * Une carte par senior suivi : dernier pointage, alerte active, a-t-il pointé aujourd'hui ?
   * L'agenda reste réservé aux formules Famille et Famille Plus : les comptes
   * Essentiel reçoivent des listes vides, sans requête agenda inutile.
   */
  async listSummaries(familyId: string, plan: SubscriptionPlan) {
    const seniorIds = await this.links.getSeniorIdsForFamily(familyId);
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);
    const appointmentLimit = new Date(startOfDay);
    appointmentLimit.setDate(appointmentLimit.getDate() + 30);
    const withAgenda = planAtLeast(plan, "FAMILLE");

    const [rawActiveAlerts, seniors, lastCheckIns, todayCheckIns, dailyItems] = await Promise.all(
      [
        this.alerts.findActiveForSeniors(seniorIds),
        this.users.findByIds(seniorIds),
        this.checkins.findLastForSeniors(seniorIds),
        this.checkins.findForSeniorsBetween(seniorIds, startOfDay, endOfDay),
        withAgenda
          ? this.dailyPlanner.getSummaries(seniorIds, startOfDay, endOfDay, now, appointmentLimit)
          : Promise.resolve([]),
      ],
    );
    const activeAlerts = await this.alerts.withHandlerNames(rawActiveAlerts);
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
        senior: {
          id: seniorId,
          fullName: senior?.fullName ?? "Inconnu",
          phone: senior?.phone ?? null,
          profilePhotoUpdatedAt: senior?.profilePhotoUpdatedAt ?? null,
        },
        lastCheckIn: lastCheckIn ?? null,
        activeAlert: activeAlertsBySeniorId.get(seniorId) ?? null,
        checkInsToday: todayCheckIns.filter((c) => c.seniorId === seniorId),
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

  /**
   * Historique borné par la formule : 7 jours, 12 mois, ou sans limite.
   * Le défaut est restrictif : sans formule connue, on sert le gratuit.
   */
  async getCheckins(familyId: string, seniorId: string, offset = 0, limit = 50, plan: SubscriptionPlan = "ESSENTIEL") {
    await this.links.assertLinked(familyId, seniorId);
    return this.checkins.findHistory(
      seniorId,
      Math.min(Math.max(limit, 1), 100),
      Math.max(offset, 0),
      historySince(plan) ?? undefined,
    );
  }

  /** Vérifie le lien familial avant de déléguer la suppression du pointage. */
  async deleteCheckIn(familyId: string, seniorId: string, checkInId: string) {
    await this.links.assertLinked(familyId, seniorId);
    await this.checkins.delete(seniorId, checkInId);
  }

  async deleteCheckIns(familyId: string, seniorId: string, checkInIds: string[]) {
    await this.links.assertLinked(familyId, seniorId);
    return this.checkins.deleteMany(seniorId, checkInIds);
  }

  async getAlerts(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.alerts.withHandlerNames(await this.alerts.findHistory(seniorId));
  }

  /** Cercle familial d'un proche : qui suit ce senior (visible des seuls proches liés). */
  async getCircleMembers(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const memberIds = await this.links.getFamilyIdsForSenior(seniorId);
    const members = await this.users.findByIds(memberIds);
    return members.map((member) => ({
      id: member.id,
      fullName: member.fullName,
      phone: member.phone,
      profilePhotoUpdatedAt: member.profilePhotoUpdatedAt,
      isMe: member.id === familyId,
    }));
  }

  /** A linked family member may share the senior's existing, expiring invite code. */
  async getCircleInvitation(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.users.getOrCreateInviteCode(seniorId);
  }

  /** Photo du senior, servie uniquement aux proches liés. */
  async openSeniorPhoto(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.users.openProfilePhoto(seniorId);
  }

  /** Filtre côté base sur les seuls seniors liés, sans requête par senior. */
  async getArchivedAlerts(familyId: string) {
    const seniorIds = await this.links.getSeniorIdsForFamily(familyId);
    const [rawAlerts, seniors] = await Promise.all([
      this.alerts.findResolvedForSeniors(seniorIds),
      this.users.findByIds(seniorIds),
    ]);
    const seniorNames = new Map(
      seniors.map((senior) => [senior.id, senior.fullName]),
    );
    const alerts = await this.alerts.withHandlerNames(rawAlerts);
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
