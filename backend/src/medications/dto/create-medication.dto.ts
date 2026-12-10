import { Transform } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class CreateMedicationDto {
  @ApiProperty({ maxLength: 120, example: "Doliprane" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;

  @ApiProperty({ maxLength: 80, example: "1 comprimé" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString() @IsNotEmpty() @MaxLength(80) dosage: string;

  @ApiProperty({ type: [String], example: ["08:00", "20:00"] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(8) @IsString({ each: true })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true, message: "Chaque horaire doit être au format HH:mm." })
  times: string[];

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsOptional() @IsString() @MaxLength(500) instructions?: string;
}
