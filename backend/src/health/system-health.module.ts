import { Module } from "@nestjs/common";
import { PushNotificationsModule } from "../push-notifications/push-notifications.module";
import { MonitoringModule } from "../monitoring/monitoring.module";
import { SystemHealthService } from "./system-health.service";

@Module({ imports: [PushNotificationsModule, MonitoringModule], providers: [SystemHealthService], exports: [SystemHealthService] })
export class SystemHealthModule {}
