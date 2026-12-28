import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RateLimitBucket } from "./rate-limit.entity";
import { RateLimitGuard } from "./rate-limit.guard";

/**
 * Limitation de débit partagée : les modules qui protègent leurs routes
 * avec @UseGuards(RateLimitGuard) importent ce module pour résoudre le
 * guard et son compteur PostgreSQL.
 */
@Module({
  imports: [TypeOrmModule.forFeature([RateLimitBucket])],
  providers: [RateLimitGuard],
  // Le guard s'instancie dans le module du contrôleur protégé : il faut
  // réexporter le dépôt avec lui, sinon l'injection échoue au démarrage.
  exports: [RateLimitGuard, TypeOrmModule],
})
export class RateLimitModule {}
