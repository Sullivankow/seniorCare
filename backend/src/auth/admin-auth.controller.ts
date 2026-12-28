import { Body, Controller, Delete, Get, Headers, Ip, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { AdminRegisterDto } from "./dto/admin-register.dto";
import { LoginDto } from "./dto/login.dto";
import { RateLimit } from "../common/rate-limit.decorator";
import { RateLimitGuard } from "../common/rate-limit.guard";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";
import { CurrentUser, AuthUser } from "../common/current-user.decorator";

@ApiTags("Administration")
@Controller("admin/auth")
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  /** Bootstrap protected by a server secret; never expose this secret in a public client bundle. */
  @Post("register")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "admin-register", limit: 3, windowMs: 60 * 60 * 1000 })
  @ApiOperation({ summary: "Créer un compte administrateur avec la clé de bootstrap" })
  register(
    @Body() dto: AdminRegisterDto,
    @Headers("x-admin-registration-key") key?: string,
    @Ip() ip?: string,
    @Headers("user-agent") userAgent?: string,
  ) {
    return this.auth.registerAdmin(dto, key, { ip, userAgent });
  }

  @Post("login")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "admin-login", limit: 5, windowMs: 15 * 60 * 1000 })
  @ApiOperation({ summary: "Connexion d'un administrateur" })
  @ApiBody({ type: LoginDto })
  login(
    @Body() dto: LoginDto,
    @Ip() ip?: string,
    @Headers("user-agent") userAgent?: string,
  ) {
    return this.auth.loginAdmin(dto, { ip, userAgent });
  }

  @Post("logout")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Déconnexion et révocation de la session administrateur courante" })
  logout(@CurrentUser() user: AuthUser) {
    return this.auth.logoutAdmin(user.id, user.sessionId);
  }

  @Post("logout-all")
  @UseGuards(JwtAuthGuard, RolesGuard, RateLimitGuard)
  @Roles(Role.ADMIN)
  @RateLimit({ scope: "admin-logout-all", limit: 5, windowMs: 15 * 60 * 1000 })
  @ApiBearerAuth()
  @ApiOperation({ summary: "Déconnexion et révocation de toutes les sessions du compte" })
  logoutAll(@CurrentUser() user: AuthUser) {
    return this.auth.logoutAdminAll(user.id);
  }

  @Get("sessions")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Lister les sessions administrateur actives du compte" })
  listSessions(@CurrentUser() user: AuthUser) {
    return this.auth.listAdminSessions(user.id, user.sessionId);
  }

  @Delete("sessions/:id")
  @UseGuards(JwtAuthGuard, RolesGuard, RateLimitGuard)
  @Roles(Role.ADMIN)
  @RateLimit({ scope: "admin-session-revoke", limit: 20, windowMs: 15 * 60 * 1000 })
  @ApiBearerAuth()
  @ApiOperation({ summary: "Révoquer une session administrateur ciblée" })
  revokeSession(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.auth.revokeAdminSession(user.id, id);
  }
}
