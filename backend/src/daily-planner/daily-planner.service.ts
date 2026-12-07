import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Between, In, Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { RealtimeEvents } from "../realtime/realtime.events";
import { CreateDailyItemDto } from "./dto/create-daily-item.dto";
import { UpdateDailyItemDto } from "./dto/update-daily-item.dto";
import { DailyItem, DailyItemType } from "./daily-item.entity";

@Injectable()
export class DailyPlannerService {
  constructor(
    @InjectRepository(DailyItem) private readonly items: Repository<DailyItem>,
    private readonly links: LinksService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async listForSenior(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const limit = new Date(startOfDay);
    limit.setDate(limit.getDate() + 30);
    return this.items.find({
      where: { seniorId, scheduledAt: Between(startOfDay, limit) },
      order: { scheduledAt: "ASC" },
    });
  }

  async create(familyId: string, seniorId: string, dto: CreateDailyItemDto) {
    await this.links.assertLinked(familyId, seniorId);
    const item = await this.items.save(
      this.items.create({
        seniorId,
        createdBy: familyId,
        type: dto.type,
        title: dto.title,
        description: dto.description || null,
        scheduledAt: new Date(dto.scheduledAt),
        completed: false,
      }),
    );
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
    const item = await this.items.findOneBy({ id: itemId, seniorId });
    if (!item) throw new NotFoundException("Élément du planning introuvable.");
    if (item.type !== DailyItemType.TASK) {
      throw new BadRequestException(
        "Seules les tâches peuvent être marquées comme terminées.",
      );
    }
    item.completed = dto.completed;
    const updated = await this.items.save(item);
    this.notify(seniorId);
    return updated;
  }

  async delete(familyId: string, seniorId: string, itemId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const result = await this.items.delete({ id: itemId, seniorId });
    if (!result.affected)
      throw new NotFoundException("Élément du planning introuvable.");
    this.notify(seniorId);
    return { deleted: true };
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
