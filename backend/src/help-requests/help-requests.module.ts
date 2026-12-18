import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { PushNotificationsModule } from "../push-notifications/push-notifications.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { DailyPlannerModule } from "../daily-planner/daily-planner.module";
import { UsersModule } from "../users/users.module";
import { HelpRequest } from "./help-request.entity";
import { HelpRequestsController } from "./help-requests.controller";
import { HelpRequestsService } from "./help-requests.service";
@Module({ imports: [TypeOrmModule.forFeature([HelpRequest]), LinksModule, PushNotificationsModule, RealtimeModule, DailyPlannerModule, UsersModule], controllers: [HelpRequestsController], providers: [HelpRequestsService] })
export class HelpRequestsModule {}
