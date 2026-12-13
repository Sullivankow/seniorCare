import { ApiProperty } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsUUID,
} from "class-validator";

export class DeleteCheckInsDto {
  @ApiProperty({
    description: "Pointages à supprimer, limités à 100 identifiants par requête",
    type: [String],
    maxItems: 100,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID("4", { each: true })
  ids: string[];
}
