import { Transform } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { DailyItemType } from "../daily-item.entity";

export class CreateDailyItemDto {
  @ApiProperty({ enum: DailyItemType })
  @IsEnum(DailyItemType)
  type: DailyItemType;

  @ApiProperty({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: "2026-12-07T14:30:00.000Z" })
  @IsISO8601()
  scheduledAt: string;

  @ApiPropertyOptional({ example: "2026-12-07T15:00:00.000Z" })
  @IsOptional()
  @IsISO8601()
  endsAt?: string;

  @ApiPropertyOptional({ maxLength: 240 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(240)
  location?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(120)
  companionName?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(120)
  specialistName?: string;
}
