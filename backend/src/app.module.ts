import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { LinksModule } from "./links/links.module";
import { CheckinsModule } from "./checkins/checkins.module";
import { AlertsModule } from "./alerts/alerts.module";
import { FamilyModule } from "./family/family.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { VoiceMessagesModule } from "./voice-messages/voice-messages.module";
import { PhotosModule } from "./photos/photos.module";
import { PushNotificationsModule } from "./push-notifications/push-notifications.module";
import { DailyPlannerModule } from "./daily-planner/daily-planner.module";
import { PrescriptionsModule } from "./prescriptions/prescriptions.module";
import { MedicationsModule } from "./medications/medications.module";
import { SpecialistsModule } from "./specialists/specialists.module";
import { HealthProfileModule } from "./health-profile/health-profile.module";
import { AdminModule } from "./admin/admin.module";
import { SupportModule } from "./support/support.module";
import { AuditModule } from "./audit/audit.module";
import { HelpRequestsModule } from "./help-requests/help-requests.module";
import { SubscriptionModule } from "./subscription/subscription.module";
import { MonitoringModule } from "./monitoring/monitoring.module";

/**
 * Module racine : connexion PostgreSQL + assemblage des modules métier.
 * Pour ajouter une fonctionnalité : créer un module dédié et l'importer ici.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres" as const,
        host: config.get<string>("DB_HOST", "localhost"),
        port: Number(config.get("DB_PORT", 5432)),
        username: config.get<string>("DB_USERNAME", "postgres"),
        password: config.get<string>("DB_PASSWORD"),
        database: config.get<string>("DB_NAME", "izivey"),
        autoLoadEntities: true, // chaque module déclare ses entités via forFeature
        synchronize: config.get("DB_SYNCHRONIZE", "false") === "true",
      }),
    }),
    UsersModule,
    AuthModule,
    LinksModule,
    RealtimeModule,
    CheckinsModule,
    AlertsModule,
    FamilyModule,
    VoiceMessagesModule,
    PhotosModule,
    PushNotificationsModule,
    DailyPlannerModule,
    PrescriptionsModule,
    MedicationsModule,
    SpecialistsModule,
    HealthProfileModule,
    AdminModule,
    SupportModule,
    AuditModule,
    HelpRequestsModule,
    SubscriptionModule,
    MonitoringModule,
  ],
})
export class AppModule {}
