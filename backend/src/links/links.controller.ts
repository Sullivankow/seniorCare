import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { LinksService } from "./links.service";
import { CreateContactDto } from "./dto/create-contact.dto";
import { UpdateContactDto } from "./dto/update-contact.dto";

@ApiTags("Répertoire")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SENIOR)
@Controller("links")
export class LinksController {
  constructor(private readonly links: LinksService) {}

  @Get("me/contacts")
  @ApiOperation({
    summary: "Liste les contacts du senior connecté",
  })
  contacts(@CurrentUser() user: AuthUser) {
    return this.links.getContactsForSenior(user.id);
  }

  @Get("me/family-members")
  @ApiOperation({ summary: "Liste les membres de la famille liés au senior connecté" })
  familyMembers(@CurrentUser() user: AuthUser) {
    return this.links.getFamilyMembersForSenior(user.id);
  }

  @Post("me/contacts")
  @ApiOperation({
    summary: "Ajoute un contact au répertoire du senior connecté",
  })
  createContact(@CurrentUser() user: AuthUser, @Body() dto: CreateContactDto) {
    return this.links.createContact(user.id, dto);
  }

  @Patch("me/contacts/:id")
  @ApiOperation({
    summary: "Modifie un contact du répertoire du senior connecté",
  })
  updateContact(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.links.updateContact(user.id, id, dto);
  }

  @Delete("me/contacts/:id")
  @ApiOperation({
    summary: "Supprime un contact du répertoire du senior connecté",
  })
  deleteContact(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.links.deleteContact(user.id, id);
  }
}
