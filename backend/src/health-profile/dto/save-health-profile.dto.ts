import { Transform } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

const emptyToNull = ({ value }: { value: unknown }) => value === "" ? null : typeof value === "string" ? value.trim() : value;
const numberOrNull = ({ value }: { value: unknown }) => value === undefined ? undefined : value === "" || value === null ? null : Number(value);

export class SaveHealthProfileDto {
  @ApiPropertyOptional({ example: "1942-06-18" })
  @Transform(emptyToNull) @IsOptional() @IsDateString() birthDate?: string | null;

  @ApiPropertyOptional({ minimum: 50, maximum: 250, example: 165 })
  @Transform(numberOrNull) @IsOptional() @IsNumber() @Min(50) @Max(250) heightCm?: number | null;

  @ApiPropertyOptional({ minimum: 2, maximum: 500, example: 68.5 })
  @Transform(numberOrNull) @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(2) @Max(500) weightKg?: number | null;

  @ApiPropertyOptional({ example: "A+" })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(5) bloodType?: string | null;

  @ApiPropertyOptional({ maxLength: 1000 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(1000) allergies?: string | null;

  @ApiPropertyOptional({ maxLength: 1500 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(1500) conditions?: string | null;

  @ApiPropertyOptional({ maxLength: 1000 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(1000) medicalNotes?: string | null;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500) mobilityNeeds?: string | null;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500) communicationNeeds?: string | null;

  @ApiPropertyOptional({ maxLength: 1000 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(1000) emergencyInstructions?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120) emergencyContactName?: string | null;

  @ApiPropertyOptional({ maxLength: 30 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(30) emergencyContactPhone?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120) insuranceProvider?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80) insuranceNumber?: string | null;
}
