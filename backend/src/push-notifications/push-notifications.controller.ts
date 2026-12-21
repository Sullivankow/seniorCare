import { Body, Controller, Delete, Get, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { PushTokenDto } from "./dto/push-token.dto";
import { PushNotificationsService } from "./push-notifications.service";
import { FamilyPushPreferencesDto } from "./dto/family-push-preferences.dto";

@ApiTags("Notifications push")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SENIOR, Role.FAMILY)
@Controller("push-tokens")
export class PushNotificationsController {
  constructor(private readonly notifications: PushNotificationsService) {}

  @Post("me")
  @ApiOperation({ summary: "Enregistrer le jeton push du compte connecté" })
  register(@CurrentUser() user: AuthUser, @Body() dto: PushTokenDto) {
    return this.notifications.register(user.id, dto.token);
  }

  @Delete("me")
  @ApiOperation({ summary: "Désenregistrer le jeton push du compte connecté" })
  unregister(@CurrentUser() user: AuthUser, @Body() dto: PushTokenDto) {
    return this.notifications.unregister(user.id, dto.token);
  }

  @Get("me/family-preferences")
  @Roles(Role.FAMILY)
  @ApiOperation({ summary: "Lire les préférences push famille par catégorie" })
  familyPreferences(@CurrentUser() user: AuthUser) {
    return this.notifications.familyPreferences(user.id);
  }

  @Patch("me/family-preferences")
  @Roles(Role.FAMILY)
  @ApiOperation({ summary: "Modifier les préférences push famille par catégorie" })
  updateFamilyPreferences(@CurrentUser() user: AuthUser, @Body() body: FamilyPushPreferencesDto) {
    return this.notifications.updateFamilyPreferences(user.id, body);
  }
}
