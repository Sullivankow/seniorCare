import { Module } from "@nestjs/common";
import { PushNotificationsModule } from "../push-notifications/push-notifications.module";
import { SystemHealthService } from "./system-health.service";

@Module({ imports: [PushNotificationsModule], providers: [SystemHealthService], exports: [SystemHealthService] })
export class SystemHealthModule {}
