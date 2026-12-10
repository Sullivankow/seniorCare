import { Transform } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;

export class SaveSpecialistDto {
  @ApiProperty({ maxLength: 120, example: "Dr. Camille Martin" })
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) fullName: string;

  @ApiProperty({ maxLength: 120, example: "Cardiologue" })
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) specialty: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @Transform(trim) @IsOptional() @IsString() @MaxLength(30) phone?: string | null;

  @ApiPropertyOptional({ maxLength: 254 })
  @Transform(trim) @IsOptional() @IsEmail() @MaxLength(254) email?: string | null;

  @ApiPropertyOptional({ maxLength: 240 })
  @Transform(trim) @IsOptional() @IsString() @MaxLength(240) address?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(trim) @IsOptional() @IsString() @MaxLength(120) clinicName?: string | null;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) notes?: string | null;
}
