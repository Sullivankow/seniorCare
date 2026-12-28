import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminSession } from "./admin-session.entity";
import { AdminSessionsService } from "./admin-sessions.service";

/**
 * Module dédié (sans dépendance métier) pour être importé à la fois par
 * l'authentification HTTP et la passerelle temps réel sans cycle.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AdminSession])],
  providers: [AdminSessionsService],
  exports: [AdminSessionsService],
})
export class AdminSessionsModule {}
