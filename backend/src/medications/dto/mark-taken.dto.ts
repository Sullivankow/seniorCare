import { ApiProperty } from "@nestjs/swagger";
import { Matches } from "class-validator";

export class MarkTakenDto {
  @ApiProperty({ example: "2026-03-15" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @ApiProperty({ example: "08:00" })
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  time: string;
}
