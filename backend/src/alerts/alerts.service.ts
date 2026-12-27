import {
  ForbiddenException,
  Logger,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Alert, AlertStatus } from "./alert.entity";
import { CreateAlertDto } from "./dto/create-alert.dto";
import { UpdateAlertPositionDto } from "./dto/update-alert-position.dto";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { RealtimeEvents } from "../realtime/realtime.events";
import { UsersService } from "../users/users.service";
import { LinksService } from "../links/links.service";
import { AuthUser } from "../common/current-user.decorator";
import { Role } from "../common/role.enum";
import { PushNotificationsService } from "../push-notifications/push-notifications.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);
  constructor(
    @InjectRepository(Alert) private readonly repo: Repository<Alert>,
    private readonly realtime: RealtimeGateway,
    private readonly users: UsersService,
    private readonly links: LinksService,
    private readonly notifications: PushNotificationsService,
    private readonly audit: AuditService,
  ) {}

  /** Déclenche une urgence et prévient immédiatement toute la famille. */
  async create(seniorId: string, dto: CreateAlertDto) {
    // Une seule alerte active à la fois : on renvoie l'existante si le senior rappuie
    const existing = await this.findActiveForSenior(seniorId);
    if (existing) return existing;

    const alert = await this.repo.save(
      this.repo.create({
        seniorId,
        message: dto.message ?? null,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
      }),
    );
    const senior = await this.users.findById(seniorId);
    this.realtime.emitToSenior(seniorId, RealtimeEvents.ALERT_CREATED, {
      alert,
      seniorName: senior?.fullName,
    });
    // L'alerte est déjà persistée et diffusée; un incident Expo ne doit jamais retarder le SOS.
    void this.links.getFamilyIdsForSenior(seniorId)
      .then((familyIds) => this.notifications.notifyUrgency(familyIds, seniorId, alert.id, senior?.fullName ?? "Votre proche"))
      .catch((error: unknown) => {
        this.logger.warn(
          `Impossible de préparer les notifications de l'alerte ${alert.id}.`,
          error instanceof Error ? error.message : undefined,
        );
      });
    return alert;
  }

  /** Attache la position GPS à l'alerte active, envoyée après coup pour ne jamais retarder le SOS. */
  async updatePosition(alertId: string, seniorId: string, dto: UpdateAlertPositionDto) {
    const alert = await this.repo.findOne({ where: { id: alertId, seniorId, status: AlertStatus.ACTIVE } });
    if (!alert) throw new NotFoundException("Alerte active introuvable.");
    alert.latitude = dto.latitude;
    alert.longitude = dto.longitude;
    const saved = await this.repo.save(alert);
    this.realtime.emitToSenior(seniorId, RealtimeEvents.ALERT_UPDATED, { alert: saved });
    return saved;
  }

  /** Clôture une alerte : autorisé pour le senior concerné ou un proche rattaché. */
  async resolve(alertId: string, user: AuthUser) {
    const alert = await this.repo.findOne({ where: { id: alertId } });
    if (!alert) throw new NotFoundException("Alerte introuvable.");

    if (user.role === Role.SENIOR && alert.seniorId !== user.id)
      throw new ForbiddenException();
    if (user.role === Role.FAMILY)
      await this.links.assertLinked(user.id, alert.seniorId);

    if (alert.status === AlertStatus.ACTIVE) {
      alert.status = AlertStatus.RESOLVED;
      alert.resolvedAt = new Date();
      alert.resolvedById = user.id;
      await this.repo.save(alert);
      const resolver = await this.users.findById(user.id);
      this.realtime.emitToSenior(
        alert.seniorId,
        RealtimeEvents.ALERT_RESOLVED,
        {
          alert,
          resolvedByName: resolver?.fullName,
        },
      );
    }
    return alert;
  }

  /** Un proche lié signale qu'il s'en occupe : coordination sans clôture prématurée. */
  async handle(alertId: string, user: AuthUser) {
    const alert = await this.repo.findOne({ where: { id: alertId } });
    if (!alert) throw new NotFoundException("Alerte introuvable.");
    if (user.role !== Role.FAMILY) throw new ForbiddenException();
    await this.links.assertLinked(user.id, alert.seniorId);
    if (alert.status !== AlertStatus.ACTIVE)
      throw new ForbiddenException("Cette urgence est déjà clôturée.");
    alert.handledById = user.id;
    alert.handledAt = new Date();
    await this.repo.save(alert);
    await this.audit.record({ actorId: user.id, action: "ALERT_HANDLED", category: "Alertes", description: "Prise en charge d’une alerte SOS.", targetType: "alert", targetId: alert.id, details: { seniorId: alert.seniorId } });
    const handler = await this.users.findById(user.id);
    const enriched = { ...alert, handledByName: handler?.fullName ?? null };
    this.realtime.emitToSenior(alert.seniorId, RealtimeEvents.ALERT_UPDATED, {
      alert: enriched,
      handledByName: enriched.handledByName,
    });
    return enriched;
  }

  /** Ajoute le nom du proche qui a pris en charge, pour l'affichage famille. */
  async withHandlerNames<T extends Alert>(alerts: T[]) {
    const handlerIds = [...new Set(alerts.map((a) => a.handledById).filter((id): id is string => Boolean(id)))];
    const handlers = await this.users.findByIds(handlerIds);
    const names = new Map(handlers.map((h) => [h.id, h.fullName]));
    return alerts.map((alert) => ({
      ...alert,
      handledByName: alert.handledById ? names.get(alert.handledById) ?? null : null,
    }));
  }

  /** Les alertes résolues constituent l'archive ; une requête couvre tous les proches liés. */
  findResolvedForSeniors(seniorIds: string[]) {
    if (seniorIds.length === 0) return Promise.resolve([] as Alert[]);
    return this.repo.find({
      where: { seniorId: In(seniorIds), status: AlertStatus.RESOLVED },
      order: { resolvedAt: "DESC", createdAt: "DESC" },
    });
  }

  /** La condition sur le statut empêche aussi une suppression concurrente d'une urgence active. */
  async deleteResolved(seniorId: string, alertId: string) {
    const result = await this.repo.delete({
      id: alertId,
      seniorId,
      status: AlertStatus.RESOLVED,
    });
    if (!result.affected)
      throw new NotFoundException("Urgence traitée introuvable.");

    this.realtime.emitToSenior(seniorId, RealtimeEvents.ALERT_DELETED, {
      alertId,
    });
    return { deleted: true };
  }

  findActiveForSenior(seniorId: string) {
    return this.repo.findOne({
      where: { seniorId, status: AlertStatus.ACTIVE },
    });
  }

  findActiveForSeniors(seniorIds: string[]) {
    if (seniorIds.length === 0) return Promise.resolve([] as Alert[]);
    return this.repo.find({
      where: { seniorId: In(seniorIds), status: AlertStatus.ACTIVE },
    });
  }

  findHistory(seniorId: string, limit = 50) {
    return this.repo.find({
      where: { seniorId },
      order: { createdAt: "DESC" },
      take: limit,
    });
  }
}
