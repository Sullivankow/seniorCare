import { Transform } from "class-transformer";
import { IsEnum, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import { HelpRequestCategory } from "./help-request.entity";

export class CreateHelpRequestDto {
  @IsUUID() familyId: string;
  @IsEnum(HelpRequestCategory) category: HelpRequestCategory;
  @IsOptional() @IsString() @MaxLength(300) @Transform(({ value }) => typeof value === "string" ? value.trim() : value) message?: string;
}
export class ResolveHelpRequestDto {
  @IsString() action: "ACCEPT" | "DECLINE";
  @IsOptional() @IsISO8601() scheduledAt?: string;
}
