import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";
import { MonitoringService } from "./monitoring.service";

/** Journal technique de la console, isolé derrière le rôle ADMIN. */
@ApiTags("Administration")
@ApiBearerAuth()
@Controller("admin/monitoring")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get("events")
  @ApiOperation({ summary: "Derniers événements techniques (erreurs, incidents)" })
  async events(@Query("limit") limitValue = "50") {
    const limit = Number.parseInt(limitValue, 10) || 50;
    return { items: await this.monitoring.recent(limit) };
  }
}
