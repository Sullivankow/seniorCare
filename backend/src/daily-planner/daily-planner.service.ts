import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Between, In, Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { RealtimeEvents } from "../realtime/realtime.events";
import { PushNotificationsService } from "../push-notifications/push-notifications.service";
import { CreateDailyItemDto } from "./dto/create-daily-item.dto";
import { UpdateDailyItemDto } from "./dto/update-daily-item.dto";
import { DailyItem, DailyItemType } from "./daily-item.entity";

@Injectable()
export class DailyPlannerService {
  constructor(
    @InjectRepository(DailyItem) private readonly items: Repository<DailyItem>,
    private readonly links: LinksService,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushNotificationsService,
  ) {}

  async listForSenior(familyId: string, seniorId: string, from?: string, to?: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.listForSeniorWindow(seniorId, from, to);
  }

  async create(familyId: string, seniorId: string, dto: CreateDailyItemDto) {
    await this.links.assertLinked(familyId, seniorId);
    return this.createItem(seniorId, familyId, dto);
  }

  /** Senior events belong to the senior account and enter the same shared feed. */
  async listForSeniorAccount(seniorId: string, from?: string, to?: string) {
    return this.listForSeniorWindow(seniorId, from, to);
  }

  async createForSenior(seniorId: string, dto: CreateDailyItemDto) {
    return this.createItem(seniorId, seniorId, dto);
  }

  private async createItem(seniorId: string, createdBy: string, dto: CreateDailyItemDto) {
    this.assertValidEndTime(dto.scheduledAt, dto.endsAt);
    const item = await this.items.save(this.items.create({
      seniorId,
      createdBy,
      type: dto.type,
      title: dto.title,
      description: dto.description || null,
      location: dto.location || null,
      companionName: dto.companionName || null,
      specialistName: dto.specialistName || null,
      scheduledAt: new Date(dto.scheduledAt),
      endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
      completed: false,
    }));
    this.notify(seniorId);
    return item;
  }

  async update(
    familyId: string,
    seniorId: string,
    itemId: string,
    dto: UpdateDailyItemDto,
  ) {
    await this.links.assertLinked(familyId, seniorId);
    return this.updateItem(seniorId, itemId, dto, undefined, true);
  }

  async updateForSenior(seniorId: string, itemId: string, dto: UpdateDailyItemDto) {
    const item = await this.items.findOneBy({ id: itemId, seniorId });
    if (!item) throw new NotFoundException("Élément du planning introuvable.");
    const isOnlyCompletionChange = dto.completed !== undefined
      && Object.keys(dto).every((key) => key === "completed");
    if (item.createdBy !== seniorId && !isOnlyCompletionChange) {
      throw new ForbiddenException("Vous pouvez modifier uniquement les éléments ajoutés depuis votre compte.");
    }
    return this.updateItem(seniorId, itemId, dto, item);
  }

  async deleteForSenior(seniorId: string, itemId: string) {
    const item = await this.items.findOneBy({ id: itemId, seniorId });
    if (!item) throw new NotFoundException("Élément du planning introuvable.");
    if (item.createdBy !== seniorId) {
      throw new ForbiddenException("Vous pouvez supprimer uniquement les éléments ajoutés depuis votre compte.");
    }
    const result = await this.items.delete({ id: itemId, seniorId });
    if (!result.affected) throw new NotFoundException("Élément du planning introuvable.");
    this.notify(seniorId);
    return { deleted: true };
  }

  async delete(familyId: string, seniorId: string, itemId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const result = await this.items.delete({ id: itemId, seniorId });
    if (!result.affected)
      throw new NotFoundException("Élément du planning introuvable.");
    this.notify(seniorId);
    return { deleted: true };
  }

  private async updateItem(
    seniorId: string,
    itemId: string,
    dto: UpdateDailyItemDto,
    existing?: DailyItem,
    notifyTaskAssignment = false,
  ) {
    const item = existing ?? await this.items.findOneBy({ id: itemId, seniorId });
    if (!item) throw new NotFoundException("Élément du planning introuvable.");

    if (dto.completed !== undefined) {
      if (item.type !== DailyItemType.TASK) {
        throw new BadRequestException("Seules les tâches peuvent être marquées comme terminées.");
      }
      item.completed = dto.completed;
    }
    if (dto.title !== undefined) item.title = dto.title;
    if (dto.description !== undefined) item.description = dto.description?.trim() || null;
    if (dto.location !== undefined) item.location = dto.location?.trim() || null;
    const companionName = dto.companionName?.trim() ?? "";
    const assignedCompanion = notifyTaskAssignment
      && dto.companionName !== undefined
      && Boolean(companionName)
      && companionName !== item.companionName;
    if (dto.companionName !== undefined) item.companionName = dto.companionName?.trim() || null;
    if (dto.specialistName !== undefined) item.specialistName = dto.specialistName?.trim() || null;
    const scheduledAt = dto.scheduledAt ?? item.scheduledAt.toISOString();
    const endsAt = dto.endsAt === undefined ? item.endsAt?.toISOString() : dto.endsAt ?? undefined;
    this.assertValidEndTime(scheduledAt, endsAt);
    if (dto.scheduledAt !== undefined) item.scheduledAt = new Date(dto.scheduledAt);
    if (dto.endsAt !== undefined) item.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;

    const updated = await this.items.save(item);
    this.notify(seniorId);
    if (assignedCompanion) void this.push.notifyTaskTaken(seniorId, updated.title, companionName);
    return updated;
  }

  private assertValidEndTime(start: string, end?: string) {
    if (end && new Date(end).getTime() <= new Date(start).getTime()) {
      throw new BadRequestException("L’heure de fin doit être après l’heure de début.");
    }
  }

  private async listForSeniorWindow(seniorId: string, from?: string, to?: string) {
    if (Boolean(from) !== Boolean(to)) {
      throw new BadRequestException("Les dates de début et de fin sont toutes deux requises.");
    }

    if (from && to) {
      const start = new Date(from);
      const end = new Date(to);
      if (end <= start) {
        throw new BadRequestException("La date de fin doit être après la date de début.");
      }
      return this.items.find({
        where: { seniorId, scheduledAt: Between(start, end) },
        order: { scheduledAt: "ASC" },
      });
    }

    // Sans période, on conserve la fenêtre courte utilisée par les anciens clients de l'API.
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const limit = new Date(startOfDay);
    limit.setDate(limit.getDate() + 30);
    return this.items.find({
      where: { seniorId, scheduledAt: Between(startOfDay, limit) },
      order: { scheduledAt: "ASC" },
    });
  }

  /** Charge les éléments du jour et les rendez-vous des 30 prochains jours en une requête. */
  async getSummaries(
    seniorIds: string[],
    dayStart: Date,
    dayEnd: Date,
    now: Date,
    appointmentLimit: Date,
  ) {
    if (seniorIds.length === 0) return [];
    return this.items.find({
      where: [
        {
          seniorId: In(seniorIds),
          type: DailyItemType.TASK,
          scheduledAt: Between(dayStart, dayEnd),
        },
        {
          seniorId: In(seniorIds),
          type: DailyItemType.APPOINTMENT,
          scheduledAt: Between(now, appointmentLimit),
        },
      ],
      order: { scheduledAt: "ASC" },
    });
  }

  private notify(seniorId: string) {
    this.realtime.emitToSenior(seniorId, RealtimeEvents.DAILY_ITEM_UPDATED, {
      seniorId,
    });
  }
}
