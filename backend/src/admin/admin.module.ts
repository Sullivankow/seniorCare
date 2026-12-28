import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { UsersModule } from "../users/users.module";
import { SystemHealthModule } from "../health/system-health.module";
import { StorageQuotaModule } from "../storage-quota/storage-quota.module";
import { BillingModeModule } from "../billing/billing-mode.module";
import { AdminSettingsService } from "./admin-settings.service";

@Module({ imports: [UsersModule, SystemHealthModule, StorageQuotaModule, BillingModeModule], controllers: [AdminController], providers: [AdminSettingsService] })
export class AdminModule {}
