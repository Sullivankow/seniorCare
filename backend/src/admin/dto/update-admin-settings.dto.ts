import { IsBoolean, IsString, MaxLength } from "class-validator";

export class UpdateAdminSettingsDto {
  @IsBoolean() notificationsEnabled!: boolean;
  @IsBoolean() securityAlertsEnabled!: boolean;
  @IsBoolean() maintenanceMode!: boolean;
  @IsString() @MaxLength(100) appVersion!: string;
  @IsString() @MaxLength(500) maintenanceMessage!: string;
  @IsBoolean() paidModeEnabled!: boolean;
}
