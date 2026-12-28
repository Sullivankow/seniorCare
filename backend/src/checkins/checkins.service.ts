import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Between, In, MoreThanOrEqual, Repository } from "typeorm";
import { CheckIn } from "./checkin.entity";
import { CreateCheckInDto } from "./dto/create-checkin.dto";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { RealtimeEvents } from "../realtime/realtime.events";
import { UsersService } from "../users/users.service";

@Injectable()
export class CheckinsService {
  constructor(
    @InjectRepository(CheckIn) private readonly repo: Repository<CheckIn>,
    private readonly realtime: RealtimeGateway,
    private readonly users: UsersService,
  ) {}

  /** Enregistre le pointage puis prévient la famille en temps réel. */
  async create(seniorId: string, dto: CreateCheckInDto) {
    const checkIn = await this.repo.save(
      this.repo.create({
        seniorId,
        status: dto.status,
        note: dto.note ?? null,
      }),
    );
    const senior = await this.users.findById(seniorId);
    this.realtime.emitToSenior(seniorId, RealtimeEvents.CHECKIN_CREATED, {
      checkIn,
      seniorName: senior?.fullName,
    });
    return checkIn;
  }

  findLast(seniorId: string) {
    return this.repo.findOne({
      where: { seniorId },
      order: { createdAt: "DESC" },
    });
  }

  findLastForSeniors(seniorIds: string[]) {
    if (seniorIds.length === 0) return Promise.resolve([] as CheckIn[]);

    // DISTINCT ON récupère le dernier pointage de chaque senior en une requête PostgreSQL.
    return this.repo
      .createQueryBuilder("checkin")
      .distinctOn(["checkin.seniorId"])
      .where("checkin.seniorId IN (:...seniorIds)", { seniorIds })
      .orderBy("checkin.seniorId", "ASC")
      .addOrderBy("checkin.createdAt", "DESC")
      .getMany();
  }

  /** Pointages du jour pour la progression matin / midi / soir du tableau de bord famille. */
  findForSeniorsBetween(seniorIds: string[], from: Date, to: Date) {
    if (seniorIds.length === 0) return Promise.resolve([] as CheckIn[]);
    return this.repo.find({
      where: { seniorId: In(seniorIds), createdAt: Between(from, to) },
      order: { createdAt: "ASC" },
    });
  }

  /** Historique paginé, borné à `since` pour les formules limitées. */
  findHistory(seniorId: string, limit = 50, offset = 0, since?: Date) {
    return this.repo.find({
      where: { seniorId, ...(since ? { createdAt: MoreThanOrEqual(since) } : {}) },
      order: { createdAt: "DESC" },
      take: limit,
      skip: offset,
    });
  }

  async delete(seniorId: string, checkInId: string) {
    const result = await this.repo.delete({ id: checkInId, seniorId });
    if (!result.affected) throw new NotFoundException("Pointage introuvable.");

    // Les écrans famille et senior recalculent leur état après cet événement.
    this.realtime.emitToSenior(seniorId, RealtimeEvents.CHECKIN_DELETED, {
      checkInId,
      seniorId,
    });
  }

  /** Supprime un lot de pointages en une requête et diffuse les suppressions réelles. */
  async deleteMany(seniorId: string, checkInIds: string[]) {
    const result = await this.repo
      .createQueryBuilder()
      .delete()
      .from(CheckIn)
      .where('"seniorId" = :seniorId', { seniorId })
      .andWhere('"id" IN (:...checkInIds)', { checkInIds })
      .returning(["id"])
      .execute();
    const deletedIds = (result.raw as Array<{ id: string }>).map(({ id }) => id);
    if (deletedIds.length > 0) {
      this.realtime.emitToSenior(seniorId, RealtimeEvents.CHECKIN_DELETED, {
        checkInIds: deletedIds,
        seniorId,
      });
    }
    return { deletedCount: deletedIds.length };
  }
}
