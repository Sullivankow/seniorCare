import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../users/user.entity";
import { SupportTicket } from "./support-ticket.entity";
import { SupportController } from "./support.controller";
import { SupportService } from "./support.service";
import { RateLimitBucket } from "../common/rate-limit.entity";
import { RateLimitGuard } from "../common/rate-limit.guard";

@Module({ imports: [TypeOrmModule.forFeature([SupportTicket, User, RateLimitBucket])], controllers: [SupportController], providers: [SupportService, RateLimitGuard] })
export class SupportModule {}
