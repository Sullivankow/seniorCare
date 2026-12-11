import { IsDateString, IsOptional } from "class-validator";

/** Période visible du calendrier ; l'absence des deux dates conserve la fenêtre historique. */
export class ListDailyItemsQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
