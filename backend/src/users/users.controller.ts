import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import { UsersService } from "./users.service";
import { CleanupUploadInterceptor } from "../common/upload/cleanup-upload.interceptor";
import { IMAGE_FILE_KINDS, IMAGE_MIME_TYPES } from "../common/upload/file-kind";
import { createUploadOptions } from "../common/upload/upload-options.factory";
import { assertUploadedFileSignature } from "../common/upload/validate-uploaded-file";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { RolesGuard } from "../common/roles.guard";
import { Roles } from "../common/roles.decorator";
import { Role } from "../common/role.enum";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { DeleteProfileDto } from "./dto/delete-profile.dto";

// Même message pour le filtre MIME et le contrôle de signature : ne pas
// révéler au client lequel des deux contrôles a rejeté le fichier.
const REJECTED_PHOTO_MESSAGE = "Format photo non pris en charge.";
const profilePhotoUploadOptions = createUploadOptions({
  maxBytes: 12 * 1024 * 1024,
  allowedMimeTypes: IMAGE_MIME_TYPES,
  rejectedMessage: REJECTED_PHOTO_MESSAGE,
});

@ApiTags("Utilisateurs")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get("me")
  @ApiOperation({ summary: "Profil de l'utilisateur connecté" })
  me(@CurrentUser() user: AuthUser) {
    return this.users.getCurrentProfile(user.id);
  }

  @Put("me")
  @ApiOperation({ summary: "Modifier son nom, son e-mail ou son téléphone" })
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  @Post("me/invite-code/renew")
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Renouveler le code d'invitation du senior connecté" })
  renewInviteCode(@CurrentUser() user: AuthUser) {
    return this.users.renewInviteCode(user.id);
  }

  @Post("me/password")
  @ApiOperation({ summary: "Changer le mot de passe du compte connecté" })
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.users.changePassword(
      user.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Post("me/photo")
  @Roles(Role.SENIOR)
  @UseInterceptors(
    FileInterceptor("photo", profilePhotoUploadOptions),
    CleanupUploadInterceptor,
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["photo"],
      properties: { photo: { type: "string", format: "binary" } },
    },
  })
  @ApiOperation({ summary: "Ajouter ou remplacer la photo de profil" })
  async uploadProfilePhoto(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException("Aucune photo reçue.");
    // Le MIME est annoncé par le client : vérifier le contenu réel avant stockage.
    await assertUploadedFileSignature(
      file,
      IMAGE_FILE_KINDS,
      REJECTED_PHOTO_MESSAGE,
    );
    return this.users.updateProfilePhoto(user.id, file);
  }

  @Get("me/photo")
  @Roles(Role.SENIOR)
  @ApiProduces("image/jpeg", "image/png", "image/webp")
  async profilePhoto(@CurrentUser() user: AuthUser) {
    const photo = await this.users.openProfilePhoto(user.id);
    return new StreamableFile(photo.stream, { type: photo.mimeType });
  }

  @Delete("me/photo")
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Supprimer la photo de profil" })
  removeProfilePhoto(@CurrentUser() user: AuthUser) {
    return this.users.removeProfilePhoto(user.id);
  }

  @Delete("me")
  @Roles(Role.SENIOR)
  @ApiOperation({ summary: "Supprimer le compte senior et ses données" })
  deleteProfile(@CurrentUser() user: AuthUser, @Body() dto: DeleteProfileDto) {
    return this.users.deleteSeniorAccount(user.id, dto.currentPassword);
  }
}
