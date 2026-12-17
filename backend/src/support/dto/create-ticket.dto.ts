import { IsIn, IsString, MaxLength, MinLength } from "class-validator";
import type { TicketCategory, TicketPriority } from "../support-ticket.entity";

export class CreateTicketDto {
  @IsString() @MinLength(5) @MaxLength(120) subject: string;
  @IsIn(["BUG", "ACCOUNT", "QUESTION", "OTHER"]) category: TicketCategory;
  @IsIn(["NORMAL", "PRIORITY"]) priority: TicketPriority;
  @IsString() @MinLength(10) @MaxLength(5000) message: string;
}
