import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { PremiumAccessGuard } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateDailyItemDto } from "./dto/create-daily-item.dto";
import { UpdateDailyItemDto } from "./dto/update-daily-item.dto";
import { ListDailyItemsQueryDto } from "./dto/list-daily-items-query.dto";
import { DailyPlannerService } from "./daily-planner.service";

@ApiTags("Planning famille")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Roles(Role.FAMILY)
@Controller("family/seniors/:seniorId/daily-items")
export class DailyPlannerController {
  constructor(private readonly planner: DailyPlannerService) {}

  @Get()
  @ApiOperation({
    summary: "Liste une période du calendrier ou les 30 prochains jours",
  })
  list(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Query() query: ListDailyItemsQueryDto,
  ) {
    return this.planner.listForSenior(user.id, seniorId, query.from, query.to);
  }

  @Post()
  @ApiOperation({
    summary: "Ajoute une tâche ou un rendez-vous au planning d'un proche",
  })
  create(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Body() dto: CreateDailyItemDto,
  ) {
    return this.planner.create(user.id, seniorId, dto);
  }

  @Patch(":itemId")
  @ApiOperation({ summary: "Modifie un événement partagé ou l'état d'une tâche" })
  update(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateDailyItemDto,
  ) {
    return this.planner.update(user.id, seniorId, itemId, dto);
  }

  @Delete(":itemId")
  @ApiOperation({ summary: "Supprime une tâche ou un rendez-vous" })
  delete(
    @CurrentUser() user: AuthUser,
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
  ) {
    return this.planner.delete(user.id, seniorId, itemId);
  }
}
