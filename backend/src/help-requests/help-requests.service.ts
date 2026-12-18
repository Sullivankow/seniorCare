import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { PushNotificationsService } from "../push-notifications/push-notifications.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { RealtimeEvents } from "../realtime/realtime.events";
import { DailyPlannerService } from "../daily-planner/daily-planner.service";
import { DailyItemType } from "../daily-planner/daily-item.entity";
import { UsersService } from "../users/users.service";
import { CreateHelpRequestDto, ResolveHelpRequestDto } from "./help-requests.dto";
import { HelpRequest, HelpRequestCategory, HelpRequestStatus } from "./help-request.entity";

const TITLES: Record<HelpRequestCategory, string> = {
  [HelpRequestCategory.GROCERIES]: "Faire des courses", [HelpRequestCategory.TRANSPORT]: "Être accompagné en voiture",
  [HelpRequestCategory.HOUSEKEEPING]: "Faire le ménage", [HelpRequestCategory.PHARMACY]: "Aller à la pharmacie",
  [HelpRequestCategory.APPOINTMENT]: "Être accompagné à un rendez-vous", [HelpRequestCategory.COMPANIONSHIP]: "Recevoir une visite",
  [HelpRequestCategory.OTHER]: "Autre demande d'aide",
};

@Injectable()
export class HelpRequestsService {
  constructor(@InjectRepository(HelpRequest) private readonly repo: Repository<HelpRequest>, private readonly links: LinksService,
    private readonly realtime: RealtimeGateway, private readonly push: PushNotificationsService, private readonly planner: DailyPlannerService,
    private readonly users: UsersService) {}

  async create(seniorId: string, dto: CreateHelpRequestDto) {
    await this.links.assertLinked(dto.familyId, seniorId);
    const request = await this.repo.save(this.repo.create({ seniorId, familyId: dto.familyId, category: dto.category,
      message: dto.message?.trim() || null, status: HelpRequestStatus.PENDING, dailyItemId: null, scheduledAt: null }));
    const senior = await this.users.findById(seniorId);
    this.realtime.server?.to(`user:${dto.familyId}`).emit(RealtimeEvents.HELP_REQUEST_UPDATED, { seniorId, requestId: request.id });
    void this.push.notifyHelpRequest(dto.familyId, seniorId, request.id, senior?.fullName ?? "Votre proche", TITLES[dto.category]);
    this.realtime.emitToSenior(seniorId, RealtimeEvents.HELP_REQUEST_UPDATED, { seniorId, requestId: request.id });
    return { ...request, title: TITLES[request.category], seniorName: senior?.fullName ?? "Votre proche" };
  }

  async listForFamily(familyId: string) {
    const rows = await this.repo.find({ where: { familyId }, order: { createdAt: "DESC" }, take: 100 });
    const names = new Map((await this.users.findByIds([...new Set(rows.map((r) => r.seniorId))])).filter(Boolean).map((u) => [u!.id, u!.fullName]));
    return rows.map((r) => ({ ...r, title: TITLES[r.category], seniorName: names.get(r.seniorId) ?? "Votre proche" }));
  }

  async resolve(familyId: string, id: string, dto: ResolveHelpRequestDto) {
    if (dto.action !== "ACCEPT" && dto.action !== "DECLINE") throw new BadRequestException("Action invalide.");
    const request = await this.repo.findOneBy({ id, familyId });
    if (!request) throw new NotFoundException("Demande introuvable.");
    if (request.status !== HelpRequestStatus.PENDING) throw new BadRequestException("Cette demande a déjà été traitée.");
    if (dto.action === "ACCEPT") {
      if (!dto.scheduledAt || new Date(dto.scheduledAt).getTime() < Date.now() - 60_000) throw new BadRequestException("Choisissez une date à venir.");
      const item = await this.planner.create(familyId, request.seniorId, { type: DailyItemType.TASK, title: TITLES[request.category],
        description: request.message ?? undefined, scheduledAt: dto.scheduledAt });
      request.dailyItemId = item.id; request.scheduledAt = item.scheduledAt; request.status = HelpRequestStatus.ACCEPTED;
    } else request.status = HelpRequestStatus.DECLINED;
    const saved = await this.repo.save(request);
    this.realtime.emitToSenior(request.seniorId, RealtimeEvents.HELP_REQUEST_UPDATED, { seniorId: request.seniorId, requestId: id });
    this.realtime.server?.to(`user:${request.familyId}`).emit(RealtimeEvents.HELP_REQUEST_UPDATED, { seniorId: request.seniorId, requestId: id });
    return { ...saved, title: TITLES[saved.category] };
  }
}
