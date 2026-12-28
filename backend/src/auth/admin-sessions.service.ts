import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { IsNull, LessThanOrEqual, MoreThan, Repository } from "typeorm";
import { AdminSession } from "./admin-session.entity";

export interface AdminSessionMetadata {
  ip?: string | null;
  userAgent?: string | null;
}

/** Cycle de vie des sessions de console : une ligne par jeton admin émis. */
@Injectable()
export class AdminSessionsService {
  constructor(
    @InjectRepository(AdminSession)
    private readonly repo: Repository<AdminSession>,
  ) {}

  async create(input: {
    adminId: string;
    expiresAt: Date;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<AdminSession> {
    // Les connexions admin sont rares : purger les lignes mortes ici évite un worker dédié.
    await this.purgeExpired();
    const session = this.repo.create({
      adminId: input.adminId,
      expiresAt: input.expiresAt,
      ip: input.ip?.slice(0, 64) ?? null,
      userAgent: input.userAgent?.slice(0, 500) ?? null,
    });
    return this.repo.save(session);
  }

  /** Session utilisable : même compte, non révoquée, non expirée. */
  findActive(adminId: string, sessionId: string): Promise<AdminSession | null> {
    return this.repo.findOne({
      where: {
        id: sessionId,
        adminId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
  }

  listActive(adminId: string): Promise<AdminSession[]> {
    return this.repo.find({
      where: { adminId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: "DESC" },
    });
  }

  /** Révoque une seule session ; `false` si elle n'existe pas ou l'est déjà. */
  async revoke(adminId: string, sessionId: string): Promise<boolean> {
    const result = await this.repo.update(
      { id: sessionId, adminId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return (result.affected ?? 0) > 0;
  }

  /** Révoque toutes les sessions du compte (compromission suspectée, "tout déconnecter"). */
  async revokeAll(adminId: string): Promise<number> {
    const result = await this.repo.update(
      { adminId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return result.affected ?? 0;
  }

  /** Les jetons expirés sont morts de toute façon : leurs lignes peuvent partir. */
  async purgeExpired(): Promise<void> {
    await this.repo.delete({ expiresAt: LessThanOrEqual(new Date()) });
  }
}
