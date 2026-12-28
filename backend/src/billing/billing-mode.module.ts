import { Module } from "@nestjs/common";
import { BillingModeService } from "./billing-mode.service";

/**
 * Monétisation sans dépendance métier : importé par l'authentification, les
 * comptes, la famille et la console, sans cycle (cf. AdminSessionsModule).
 */
@Module({
  providers: [BillingModeService],
  exports: [BillingModeService],
})
export class BillingModeModule {}
