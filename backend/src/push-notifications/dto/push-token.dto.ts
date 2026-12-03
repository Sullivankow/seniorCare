import { IsString, Matches, MaxLength } from "class-validator";

export class PushTokenDto {
  @IsString()
  @MaxLength(255)
  @Matches(/^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/)
  token: string;
}
