import { Global, Module } from "@nestjs/common";
import { AuditService } from "./audit.service";

/** Shared audit writer used by authentication and business modules. */
@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
