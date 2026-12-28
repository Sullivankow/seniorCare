import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  ParseIntPipe,
  Query,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { FamilyService } from "./family.service";
import { LinkSeniorDto } from "./dto/link-senior.dto";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { resolvePlan } from "../common/subscription-plans";
import { RateLimit } from "../common/rate-limit.decorator";
import { RateLimitGuard } from "../common/rate-limit.guard";
import { DeleteCheckInsDto } from "./dto/delete-checkins.dto";

/**
 * Routes utilisées par l'app FAMILLE.
 * Socle gratuit (formule Essentiel) : les plafonds de la formule
 * (proches suivis, historique, agenda) sont appliqués dans le service.
 */
@ApiTags("Famille")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.FAMILY)
@Controller("family")
export class FamilyController {
  constructor(private readonly family: FamilyService) {}

  @Post("seniors")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "invite-code", limit: 5, windowMs: 15 * 60 * 1000 })
  @ApiOperation({ summary: "Suivre un senior grâce à son code d'invitation" })
  link(@CurrentUser() user: AuthUser, @Body() dto: LinkSeniorDto) {
    return this.family.linkSenior(user.id, dto.inviteCode, user.effectivePlan ?? resolvePlan(user));
  }

  @Delete("me/members/:familyId")
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Retirer l'accès d'un proche au senior connecté" })
  removeFamilyMember(
    @CurrentUser() user: AuthUser,
    @Param("familyId", ParseUUIDPipe) familyId: string,
  ) {
    return this.family.removeFamilyMember(user.id, familyId);
  }

  @Get("seniors")
  @ApiOperation({ summary: "Tableau de bord : état de chacun de mes proches" })
  list(@CurrentUser() user: AuthUser) {
    return this.family.listSummaries(user.id, user.effectivePlan ?? resolvePlan(user));
  }

  @Get("alerts/archive")
  @ApiOperation({ summary: "Archive des urgences traitées des proches suivis" })
  archivedAlerts(@CurrentUser() user: AuthUser) {
    return this.family.getArchivedAlerts(user.id);
  }

  @Get("seniors/:seniorId/members")
  @ApiOperation({ summary: "Cercle familial d'un proche suivi" })
  members(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
  ) {
    return this.family.getCircleMembers(user.id, seniorId);
  }

  @Get("seniors/:seniorId/invitation")
  @ApiOperation({ summary: "Code à partager pour inviter un proche dans le cercle familial" })
  invitation(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
  ) {
    return this.family.getCircleInvitation(user.id, seniorId);
  }

  @Get("seniors/:seniorId/photo")
  @ApiOperation({ summary: "Photo d'un proche suivi (proches liés uniquement)" })
  async seniorPhoto(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
  ) {
    const photo = await this.family.openSeniorPhoto(user.id, seniorId);
    return new StreamableFile(photo.stream, { type: photo.mimeType });
  }

  @Get("seniors/:seniorId/checkins")
  @ApiOperation({ summary: "Historique des pointages d'un proche" })
  checkins(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Query("offset", new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Query("limit", new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    return this.family.getCheckins(user.id, seniorId, offset, limit, user.effectivePlan ?? resolvePlan(user));
  }

  @Delete("seniors/:seniorId/checkins")
  @ApiOperation({ summary: "Supprime plusieurs pointages de l'historique d'un proche" })
  deleteCheckIns(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Body() dto: DeleteCheckInsDto,
  ) {
    return this.family.deleteCheckIns(user.id, seniorId, dto.ids);
  }

  @Delete("seniors/:seniorId/checkins/:checkInId")
  @ApiOperation({ summary: "Supprime un pointage de l'historique d'un proche" })
  deleteCheckIn(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Param("checkInId", ParseUUIDPipe) checkInId: string,
  ) {
    return this.family.deleteCheckIn(user.id, seniorId, checkInId);
  }

  @Get("seniors/:seniorId/alerts")
  @ApiOperation({ summary: "Historique des alertes d'un proche" })
  alerts(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
  ) {
    return this.family.getAlerts(user.id, seniorId);
  }

  @Delete("seniors/:seniorId/alerts/:alertId")
  @ApiOperation({ summary: "Supprime une urgence traitée d'un proche suivi" })
  deleteArchivedAlert(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Param("alertId", ParseUUIDPipe) alertId: string,
  ) {
    return this.family.deleteArchivedAlert(user.id, seniorId, alertId);
  }
}
