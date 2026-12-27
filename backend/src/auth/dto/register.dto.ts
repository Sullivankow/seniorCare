import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsString,
  IsOptional,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { Transform } from "class-transformer";
import { Role } from "../../common/role.enum";

export class RegisterDto {
  @ApiProperty({ example: "Jeanne Martin" })
  @IsString()
  @MinLength(2)
  fullName: string;

  @ApiPropertyOptional({ example: "06 12 34 56 78", maxLength: 30 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() || undefined : value))
  @IsString()
  @MaxLength(30)
  @Matches(/^(?=(?:.*\d){6,})\+?[\d\s().-]{6,30}$/)
  phone?: string;

  @ApiProperty({ example: "jeanne@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "motdepasse123", minLength: 12 })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;

  @ApiProperty({ enum: [Role.SENIOR, Role.FAMILY], example: Role.SENIOR })
  // L'inscription publique ne crée jamais d'administrateur : la création admin
  // passe par /api/admin/auth/register, protégée par ADMIN_REGISTRATION_KEY.
  @IsIn([Role.SENIOR, Role.FAMILY])
  role: Role;

  @ApiProperty({
    example: true,
    description: "Acceptation obligatoire des conditions d’utilisation.",
  })
  @IsBoolean()
  @Equals(true)
  termsAccepted: boolean;

  @ApiProperty({
    example: true,
    description: "Acceptation obligatoire de la politique de confidentialité.",
  })
  @IsBoolean()
  @Equals(true)
  privacyPolicyAccepted: boolean;
}
