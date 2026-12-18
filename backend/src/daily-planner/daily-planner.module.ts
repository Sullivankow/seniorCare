import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { PushNotificationsModule } from "../push-notifications/push-notifications.module";
import { DailyItem } from "./daily-item.entity";
import { DailyPlannerController } from "./daily-planner.controller";
import { DailyPlannerService } from "./daily-planner.service";
import { SeniorDailyPlannerController } from "./senior-daily-planner.controller";

@Module({
  imports: [TypeOrmModule.forFeature([DailyItem]), LinksModule, RealtimeModule, PushNotificationsModule],
  controllers: [DailyPlannerController, SeniorDailyPlannerController],
  providers: [DailyPlannerService],
  exports: [DailyPlannerService],
})
export class DailyPlannerModule {}
