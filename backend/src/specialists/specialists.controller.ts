import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RequirePlan } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { SaveSpecialistDto } from "./dto/save-specialist.dto";
import { SpecialistsService } from "./specialists.service";

@ApiTags("Médecins spécialistes")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, RequirePlan("FAMILLE_PLUS"))
@Roles(Role.FAMILY)
@Controller("family/seniors/:seniorId/specialists")
export class SpecialistsController {
  constructor(private readonly specialists: SpecialistsService) {}

  @Get() @ApiOperation({ summary: "Liste les spécialistes d'un senior lié" })
  list(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string) {
    return this.specialists.list(user.id, seniorId);
  }

  @Post() @ApiOperation({ summary: "Ajoute un spécialiste" })
  create(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Body() dto: SaveSpecialistDto) {
    return this.specialists.create(user.id, seniorId, dto);
  }

  @Patch(":specialistId") @ApiOperation({ summary: "Modifie un spécialiste" })
  update(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Param("specialistId", ParseUUIDPipe) id: string, @Body() dto: SaveSpecialistDto) {
    return this.specialists.update(user.id, seniorId, id, dto);
  }

  @Delete(":specialistId") @ApiOperation({ summary: "Supprime un spécialiste" })
  delete(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Param("specialistId", ParseUUIDPipe) id: string) {
    return this.specialists.delete(user.id, seniorId, id);
  }
}
