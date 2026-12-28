import { Module } from "@nestjs/common";
import { StorageQuotaService } from "./storage-quota.service";

/**
 * Quotas de stockage, sans dépendance métier : importé par les modules
 * d'upload (photos, vocaux, ordonnances) et la console, sans cycle.
 */
@Module({
  providers: [StorageQuotaService],
  exports: [StorageQuotaService],
})
export class StorageQuotaModule {}
