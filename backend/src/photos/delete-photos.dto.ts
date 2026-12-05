import { ApiProperty } from "@nestjs/swagger";
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from "class-validator";

export class DeletePhotosDto {
  @ApiProperty({ type: [String], format: "uuid", maxItems: 100 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID("4", { each: true })
  photoIds: string[];
}
