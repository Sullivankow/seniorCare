import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { UpdateAlertPositionDto } from './dto/update-alert-position.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { Role } from '../common/role.enum';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { RateLimit } from '../common/rate-limit.decorator';

/**
 * Alertes : la sécurité ne dépend d'aucune formule, gratuite pour tous les rôles.
 * Seuls le JWT, le rôle et le lien famille-senior (dans le service) protègent ces routes.
 */
@ApiTags('Alertes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Post()
  @Roles(Role.SENIOR)
  @UseGuards(RateLimitGuard)
  // Seuil volontairement large : un SOS légitime ne doit jamais être bloqué.
  // L'alerte active unique absorbe déjà les déclenchements répétés.
  @RateLimit({ scope: 'alert-create', limit: 10, windowMs: 60 * 60 * 1000 })
  @ApiOperation({ summary: "Déclencher une urgence (bouton SOS) – la famille est prévenue en temps réel" })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAlertDto) {
    return this.alerts.create(user.id, dto);
  }

  @Get('me/active')
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Mon alerte active (null s'il n'y en a pas)" })
  async myActive(@CurrentUser() user: AuthUser) {
    return (await this.alerts.findActiveForSenior(user.id)) ?? null;
  }

  @Patch(':id/position')
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Attacher la position GPS à l'alerte active (après l'envoi immédiat du SOS)" })
  updatePosition(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAlertPositionDto) {
    return this.alerts.updatePosition(id, user.id, dto);
  }

  @Post(':id/handle')
  @Roles(Role.FAMILY)
  @ApiOperation({ summary: "Prendre une urgence en charge (coordination familiale)" })
  handle(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.alerts.handle(id, user);
  }

  @Post(':id/resolve')
  @Roles(Role.SENIOR, Role.FAMILY)
  @ApiOperation({ summary: 'Clôturer une alerte (senior concerné ou proche rattaché)' })
  resolve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.alerts.resolve(id, user);
  }
}
