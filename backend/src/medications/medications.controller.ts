import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { PremiumAccessGuard } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateMedicationDto } from "./dto/create-medication.dto";
import { MedicationsService } from "./medications.service";

@ApiTags("Soins et traitements")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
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
