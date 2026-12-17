import { IsIn, IsString, MaxLength, MinLength } from "class-validator";
import type { TicketStatus } from "../support-ticket.entity";

export class ReplyTicketDto {
  @IsString() @MinLength(1) @MaxLength(5000) body: string;
}

export class UpdateTicketStatusDto {
  @IsIn(["OPEN", "IN_PROGRESS", "WAITING_USER", "RESOLVED"]) status: TicketStatus;
}
