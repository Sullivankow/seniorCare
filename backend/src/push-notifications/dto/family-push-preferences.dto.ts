import { IsBoolean, IsOptional } from "class-validator";

export class FamilyPushPreferencesDto {
  @IsOptional()
  @IsBoolean()
  urgencyEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  helpRequestsEnabled?: boolean;
}
