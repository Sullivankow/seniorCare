import { Module } from "@nestjs/common";
import { FamilyService } from "./family.service";
import { FamilyController } from "./family.controller";
import { LinksModule } from "../links/links.module";
import { UsersModule } from "../users/users.module";
import { CheckinsModule } from "../checkins/checkins.module";
import { AlertsModule } from "../alerts/alerts.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { DailyPlannerModule } from "../daily-planner/daily-planner.module";
import { RateLimitGuard } from "../common/rate-limit.guard";
import { RateLimitBucket } from "../common/rate-limit.entity";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([RateLimitBucket]),
    LinksModule,
    UsersModule,
    CheckinsModule,
    AlertsModule,
    RealtimeModule,
    DailyPlannerModule,
  ],
  providers: [FamilyService, RateLimitGuard],
  controllers: [FamilyController],
})
export class FamilyModule {}
