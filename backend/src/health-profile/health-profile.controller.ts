import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RequirePlan } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { SaveHealthProfileDto } from "./dto/save-health-profile.dto";
import { HealthProfileService } from "./health-profile.service";

@ApiTags("Informations santé du senior")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, RequirePlan("FAMILLE_PLUS"))
@Roles(Role.FAMILY)
@Controller("family/seniors/:seniorId/health-profile")
export class HealthProfileController {
  constructor(private readonly profiles: HealthProfileService) {}

  @Get() @ApiOperation({ summary: "Consulte la fiche d'informations du senior lié" })
  get(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string) {
    return this.profiles.get(user.id, seniorId);
  }

  @Put() @ApiOperation({ summary: "Met à jour les informations du senior" })
  save(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Body() dto: SaveHealthProfileDto) {
    return this.profiles.save(user.id, seniorId, dto);
  }
}
