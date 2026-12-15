import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";

/** Endpoints de la console, isolés derrière le rôle ADMIN. */
@ApiTags("Administration")
@ApiBearerAuth()
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly dataSource: DataSource) {}

  @Get("dashboard")
  @ApiOperation({ summary: "Données de synthèse de la console admin" })
  dashboard() {
    // Les domaines support et audit n'ont pas encore de stockage métier dans l'API.
    // Renvoyer des collections vides garde un contrat stable sans inventer de données.
    return { users: [], tickets: [], alerts: [], audit: [] };
  }

  @Get("health")
  @ApiOperation({ summary: "État de disponibilité de l'API et de PostgreSQL" })
  async health() {
    await this.dataSource.query("SELECT 1");
    return { backend: "En ligne", database: "Opérationnelle", push: "Non configuré" };
  }
}
