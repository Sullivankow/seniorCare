import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CreateTicketDto } from "./dto/create-ticket.dto";
import { ReplyTicketDto, UpdateTicketStatusDto } from "./dto/reply-ticket.dto";
import { SupportService } from "./support.service";
import { RateLimit } from "../common/rate-limit.decorator";
import { RateLimitGuard } from "../common/rate-limit.guard";

@ApiTags("Support")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post("support/tickets")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "support-ticket-create", limit: 5, windowMs: 60 * 60 * 1000 })
  @Roles(Role.SENIOR, Role.FAMILY)
  @ApiOperation({ summary: "Créer un ticket de support pour le compte connecté" })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) { return this.support.create(user, dto); }

  @Get("support/tickets/me")
  @Roles(Role.SENIOR, Role.FAMILY)
  listMine(@CurrentUser() user: AuthUser) { return this.support.listMine(user); }

  @Get("support/tickets/me/:id")
  @Roles(Role.SENIOR, Role.FAMILY)
  findMine(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) { return this.support.findMine(user, id); }

  @Post("support/tickets/me/:id/replies")
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: "support-ticket-reply", limit: 20, windowMs: 60 * 60 * 1000 })
  @Roles(Role.SENIOR, Role.FAMILY)
  replyMine(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: ReplyTicketDto) { return this.support.replyMine(user, id, dto.body); }

  @Get("admin/support/tickets")
  @Roles(Role.ADMIN)
  listAdmin(@Query("status") status?: string) { return this.support.listAdmin(status); }

  @Get("admin/support/tickets/:id")
  @Roles(Role.ADMIN)
  findAdmin(@Param("id", ParseUUIDPipe) id: string) { return this.support.findAdmin(id); }

  @Post("admin/support/tickets/:id/replies")
  @Roles(Role.ADMIN)
  reply(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser, @Body() dto: ReplyTicketDto) { return this.support.reply(id, admin, dto); }

  @Patch("admin/support/tickets/:id/status")
  @Roles(Role.ADMIN)
  updateStatus(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateTicketStatusDto, @CurrentUser() admin: AuthUser) { return this.support.updateStatus(id, dto, admin); }
}
