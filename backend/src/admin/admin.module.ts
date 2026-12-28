import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { UsersModule } from "../users/users.module";
import { SystemHealthModule } from "../health/system-health.module";
import { StorageQuotaModule } from "../storage-quota/storage-quota.module";
import { AdminSettingsService } from "./admin-settings.service";

@Module({ imports: [UsersModule, SystemHealthModule, StorageQuotaModule], controllers: [AdminController], providers: [AdminSettingsService] })
export class AdminModule {}
