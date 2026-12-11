import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { PasswordResetService } from "./password-reset.service";
import { RateLimit } from "../common/rate-limit.decorator";
import { RateLimitGuard } from "../common/rate-limit.guard";

@ApiTags("Authentification")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Post("register")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "register", limit: 5, windowMs: 60 * 60 * 1000 })
  @ApiOperation({ summary: "Créer un compte (senior ou famille)" })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post("login")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "login", limit: 5, windowMs: 15 * 60 * 1000 })
  @ApiOperation({ summary: "Se connecter et obtenir un token JWT" })
  @ApiBody({ type: LoginDto })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post("forgot-password")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "forgot-password", limit: 3, windowMs: 15 * 60 * 1000 })
  @ApiOperation({
    summary: "Demander un lien de réinitialisation du mot de passe",
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.passwordReset.requestReset(dto.email);
  }

  @Post("reset-password")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "reset-password", limit: 5, windowMs: 15 * 60 * 1000 })
  @ApiOperation({
    summary: "Réinitialiser le mot de passe avec un jeton valide",
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.passwordReset.resetPassword(dto.token, dto.newPassword);
  }
}
