import { Transform } from "class-transformer";
import { IsBoolean, IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateDailyItemDto {
  @ApiPropertyOptional()
  @ValidateIf((_object, value) => value !== undefined) @IsBoolean()
  completed?: boolean;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @ValidateIf((_object, value) => value !== undefined) @IsString() @IsNotEmpty() @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional()
  @ValidateIf((_object, value) => value !== undefined) @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  endsAt?: string | null;

  @ApiPropertyOptional({ maxLength: 240 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(240)
  location?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(120)
  companionName?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(120)
  specialistName?: string | null;
}
