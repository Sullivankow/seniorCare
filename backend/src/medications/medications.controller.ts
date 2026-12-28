import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RequirePlan } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateMedicationDto } from "./dto/create-medication.dto";
import { MarkTakenDto } from "./dto/mark-taken.dto";
import { MedicationsService } from "./medications.service";

@ApiTags("Soins et traitements")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, RequirePlan("FAMILLE_PLUS"))
@Roles(Role.FAMILY)
@Controller("family/seniors/:seniorId/medications")
export class MedicationsController {
  constructor(private readonly medications: MedicationsService) {}

  @Get()
  @ApiOperation({ summary: "Liste les traitements d'un senior lié" })
  list(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string) {
    return this.medications.list(user.id, seniorId);
  }

  @Post()
  @ApiOperation({ summary: "Ajoute un médicament et ses horaires de prise" })
  create(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Body() dto: CreateMedicationDto) {
    return this.medications.create(user.id, seniorId, dto);
  }

  @Patch(":medicationId")
  @ApiOperation({ summary: "Modifie un médicament et ses horaires de prise" })
  update(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Param("medicationId", ParseUUIDPipe) medicationId: string, @Body() dto: CreateMedicationDto) {
    return this.medications.update(user.id, seniorId, medicationId, dto);
  }

  @Delete(":medicationId")
  @ApiOperation({ summary: "Supprime un traitement" })
  delete(@CurrentUser() user: AuthUser, @Param("seniorId", ParseUUIDPipe) seniorId: string, @Param("medicationId", ParseUUIDPipe) medicationId: string) {
    return this.medications.delete(user.id, seniorId, medicationId);
  }
}

/** Routes senior séparées des opérations famille pour garder des permissions lisibles. */
@ApiTags("Soins et traitements (senior)")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SENIOR)
@Controller("senior/medications")
export class SeniorMedicationsController {
  constructor(private readonly medications: MedicationsService) {}

  @Get()
  @ApiOperation({ summary: "Liste les traitements et prises confirmées du jour" })
  list(@CurrentUser() user: AuthUser, @Query("date") date: string, @Query("through") through?: string) {
    return this.medications.listForSenior(user.id, date, through);
  }

  @Post(":medicationId/taken")
  @ApiOperation({ summary: "Confirme une prise planifiée" })
  markTaken(@CurrentUser() user: AuthUser, @Param("medicationId", ParseUUIDPipe) medicationId: string, @Body() dto: MarkTakenDto) {
    return this.medications.markTaken(user.id, medicationId, dto.date, dto.time);
  }
}
