import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class CreatePrescriptionDto {
  @ApiPropertyOptional({ maxLength: 180 })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  title?: string;

  @ApiPropertyOptional({ example: "2026-03-15" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  renewalDate?: string;
}
