import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { UsersModule } from "../users/users.module";
import { SystemHealthModule } from "../health/system-health.module";

@Module({ imports: [UsersModule, SystemHealthModule], controllers: [AdminController] })
export class AdminModule {}
