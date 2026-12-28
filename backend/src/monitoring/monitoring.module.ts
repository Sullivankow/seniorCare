import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SentryModule } from "@sentry/nestjs/setup";
import { MonitoringEvent } from "./monitoring-events.entity";
import { MonitoringService } from "./monitoring.service";
import { HealthController } from "./health.controller";
import { MonitoringController } from "./monitoring.controller";
import { MonitoringExceptionFilter } from "./monitoring-exception.filter";

/**
 * Supervision : sondes publiques de disponibilité, journal technique
 * persisté pour la console admin et remontée des erreurs vers Sentry.
 */
@Module({
  imports: [SentryModule.forRoot(), TypeOrmModule.forFeature([MonitoringEvent])],
  controllers: [HealthController, MonitoringController],
  providers: [MonitoringService, { provide: APP_FILTER, useClass: MonitoringExceptionFilter }],
  exports: [MonitoringService],
})
export class MonitoringModule {}
