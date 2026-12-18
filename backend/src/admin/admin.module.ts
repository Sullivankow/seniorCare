import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { UsersModule } from "../users/users.module";
import { SystemHealthModule } from "../health/system-health.module";
import { AdminSettingsService } from "./admin-settings.service";

@Module({ imports: [UsersModule, SystemHealthModule], controllers: [AdminController], providers: [AdminSettingsService] })
export class AdminModule {}
