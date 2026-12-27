import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";

/** Aucun champ de rôle n'est accepté : cette route ne crée que des comptes admin. */
export class AdminRegisterDto {
  @ApiProperty({ example: "Sullivan Kowalski" })
  @IsString()
  @MinLength(2)
  fullName: string;

  @ApiProperty({ example: "admin@izivey.fr" })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 12 })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}
