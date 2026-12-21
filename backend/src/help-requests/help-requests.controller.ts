import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { PremiumAccessGuard } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateHelpRequestDto, ResolveHelpRequestDto } from "./help-requests.dto";
import { HelpRequestsService } from "./help-requests.service";

@ApiTags("Demandes d'aide") @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Controller()
export class HelpRequestsController {
  constructor(private readonly requests: HelpRequestsService) {}
  @Post("senior/help-requests") @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Envoie une demande d'aide à un membre lié" })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateHelpRequestDto) { return this.requests.create(user.id, dto); }
  @Get("family/help-requests") @Roles(Role.FAMILY)
  @ApiOperation({ summary: "Liste les demandes adressées au proche connecté" })
  list(@CurrentUser() user: AuthUser) { return this.requests.listForFamily(user.id); }
  @Patch("family/help-requests/:id") @Roles(Role.FAMILY)
  @ApiOperation({ summary: "Accepte ou refuse une demande d'aide" })
  resolve(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: ResolveHelpRequestDto) { return this.requests.resolve(user.id, id, dto); }
}
