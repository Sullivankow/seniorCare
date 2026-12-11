import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length, Matches } from "class-validator";

export class ResetPasswordDto {
  @ApiProperty({ description: "Jeton reçu par e-mail" })
  @IsString()
  @Length(32, 256)
  token: string;

  @ApiProperty({ minLength: 12, example: "nouveau-mot-de-passe" })
  @IsString()
  @Length(12, 128)
  @Matches(/\S/, { message: "Le mot de passe ne peut pas être vide." })
  newPassword: string;
}
