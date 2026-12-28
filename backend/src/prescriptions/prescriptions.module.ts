import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { Prescription } from "./prescription.entity";
import { PrescriptionsController } from "./prescriptions.controller";
import { PrescriptionsService } from "./prescriptions.service";
import { PrescriptionStorageService } from "./prescription-storage.service";
import { StorageQuotaModule } from "../storage-quota/storage-quota.module";

@Module({
  imports: [TypeOrmModule.forFeature([Prescription]), LinksModule, StorageQuotaModule],
  controllers: [PrescriptionsController],
  providers: [PrescriptionsService, PrescriptionStorageService],
})
export class PrescriptionsModule {}
