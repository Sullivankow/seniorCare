import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateDailyItemDto } from "./dto/create-daily-item.dto";
import { UpdateDailyItemDto } from "./dto/update-daily-item.dto";
import { ListDailyItemsQueryDto } from "./dto/list-daily-items-query.dto";
import { DailyPlannerService } from "./daily-planner.service";

/** Senior routes are separate so each request is automatically scoped to the signed-in senior. */
@ApiTags("Agenda du senior")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SENIOR)
@Controller("senior/daily-items")
export class SeniorDailyPlannerController {
  constructor(private readonly planner: DailyPlannerService) {}

  @Get()
  @ApiOperation({ summary: "Consulte l'agenda partagé du senior connecté" })
  list(@CurrentUser() user: AuthUser, @Query() query: ListDailyItemsQueryDto) {
    return this.planner.listForSeniorAccount(user.id, query.from, query.to);
  }

  @Post()
  @ApiOperation({ summary: "Ajoute un événement à son agenda partagé" })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDailyItemDto) {
    return this.planner.createForSenior(user.id, dto);
  }

  @Patch(":itemId")
  @ApiOperation({ summary: "Modifie un événement créé par le senior connecté" })
  update(@CurrentUser() user: AuthUser, @Param("itemId", ParseUUIDPipe) itemId: string, @Body() dto: UpdateDailyItemDto) {
    return this.planner.updateForSenior(user.id, itemId, dto);
  }

  @Delete(":itemId")
  @ApiOperation({ summary: "Supprime un événement créé par le senior connecté" })
  delete(@CurrentUser() user: AuthUser, @Param("itemId", ParseUUIDPipe) itemId: string) {
    return this.planner.deleteForSenior(user.id, itemId);
  }
}
