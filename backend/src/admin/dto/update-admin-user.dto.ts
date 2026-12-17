import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { Role } from "../../common/role.enum";

export class UpdateAdminUserDto {
  @IsString() @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @MinLength(2) @MaxLength(100) fullName: string;

  @IsEmail() @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  @MaxLength(254) email: string;

  @IsOptional() @IsString() @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @MaxLength(30) phone?: string | null;
}

export class UpdateAdminUserRoleDto {
  @IsEnum(Role) role: Role;
}

export class UpdateAdminUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}
