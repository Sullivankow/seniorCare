import { ApiProperty } from "@nestjs/swagger";
import { IsEmail } from "class-validator";

export class ForgotPasswordDto {
  @ApiProperty({ example: "senior@exemple.fr" })
  @IsEmail({}, { message: "Adresse e-mail invalide." })
  email: string;
}
