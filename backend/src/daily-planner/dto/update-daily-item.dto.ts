import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean } from "class-validator";

export class UpdateDailyItemDto {
  @ApiProperty()
  @IsBoolean()
  completed: boolean;
}
