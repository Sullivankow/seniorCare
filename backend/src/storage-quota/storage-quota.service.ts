import { Injectable, PayloadTooLargeException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";
import { formatBytesFr, resolveStorageQuotaBytes } from "./storage-quota.config";

export interface SeniorStorageUsage {
  usedBytes: number;
  quotaBytes: number;
}

/**
 * Quota de l'espace senior : photos, messages vocaux et ordonnances cumulés.
 * L'usage est recalculé depuis les métadonnées à chaque contrôle : une
 * suppression libère immédiatement de l'espace, sans compteur à maintenir.
 * Les photos de profil sont exclues, bornées par construction (une par
 * compte, plafond par fichier).
 */
@Injectable()
export class StorageQuotaService {
  readonly quotaBytes: number;

  constructor(
    private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.quotaBytes = resolveStorageQuotaBytes(config);
  }

  async getUsage(seniorId: string): Promise<SeniorStorageUsage> {
    const usages = await this.usageForMany([seniorId]);
    return { usedBytes: usages[seniorId] ?? 0, quotaBytes: this.quotaBytes };
  }

  /** Usage groupé (console admin) : une seule requête pour toute une page. */
  async usageForMany(seniorIds: string[]): Promise<Record<string, number>> {
    const uniqueIds = [...new Set(seniorIds)];
    const usages: Record<string, number> = Object.fromEntries(
      uniqueIds.map((id) => [id, 0]),
    );
    if (uniqueIds.length === 0) return usages;
    const rows = await this.dataSource.query(
      `SELECT "seniorId", sum("fileSizeBytes")::bigint AS "usedBytes" FROM (
        SELECT "seniorId", "fileSizeBytes" FROM family_photos WHERE "seniorId" = ANY($1)
        UNION ALL SELECT "seniorId", "fileSizeBytes" FROM voice_messages WHERE "seniorId" = ANY($1)
        UNION ALL SELECT "seniorId", "fileSizeBytes" FROM prescriptions WHERE "seniorId" = ANY($1)
      ) media GROUP BY "seniorId"`,
      [uniqueIds],
    );
    for (const row of rows as Array<{ seniorId: string; usedBytes: string }>) {
      usages[row.seniorId] = Number(row.usedBytes);
    }
    return usages;
  }

  /**
   * Refuse un upload qui ferait déborder l'espace. Appelé avant toute écriture
   * stockage pour ne jamais laisser d'octets orphelins. Deux uploads concurrents
   * peuvent passer ensemble : le dépassement reste borné par le plafond par
   * fichier (20 Mo max), acceptable pour un quota de protection des coûts.
   */
  async assertFits(seniorId: string, incomingBytes: number): Promise<void> {
    const { usedBytes } = await this.getUsage(seniorId);
    if (usedBytes + incomingBytes <= this.quotaBytes) return;
    throw new PayloadTooLargeException({
      code: "STORAGE_QUOTA_EXCEEDED",
      message:
        `Espace de stockage saturé : ${formatBytesFr(usedBytes)} utilisés sur ${formatBytesFr(this.quotaBytes)}. ` +
        "Supprimez des photos, vocaux ou ordonnances pour libérer de l’espace.",
      usedBytes,
      quotaBytes: this.quotaBytes,
    });
  }
}
