import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { PremiumAccessGuard } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CleanupUploadInterceptor } from "../common/upload/cleanup-upload.interceptor";
import { IMAGE_FILE_KINDS, IMAGE_MIME_TYPES } from "../common/upload/file-kind";
import { createUploadOptions } from "../common/upload/upload-options.factory";
import { assertUploadedFileSignature } from "../common/upload/validate-uploaded-file";
import { CreatePhotoDto } from "./photo.dto";
import { DeletePhotosDto } from "./delete-photos.dto";
import { PhotosService } from "./photos.service";

// Même message pour le filtre MIME et le contrôle de signature : ne pas
// révéler au client lequel des deux contrôles a rejeté le fichier.
const REJECTED_PHOTO_MESSAGE = "Format photo non pris en charge.";

const photoUploadOptions = createUploadOptions({
  maxBytes: 12 * 1024 * 1024,
  allowedMimeTypes: IMAGE_MIME_TYPES,
  rejectedMessage: REJECTED_PHOTO_MESSAGE,
});

@ApiTags("Photos familiales")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Controller("family/seniors")
export class FamilyPhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post(":seniorId/photos")
  @Roles(Role.FAMILY)
  @UseInterceptors(
    FileInterceptor("photo", photoUploadOptions),
    CleanupUploadInterceptor,
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["photo"],
      properties: {
        photo: { type: "string", format: "binary" },
        caption: { type: "string", maxLength: 500 },
        memoryDate: { type: "string", format: "date" },
        surpriseDate: { type: "string", format: "date" },
      },
    },
  })
  @ApiOperation({ summary: "Ajoute une photo à l'album d'un senior lié" })
  async create(
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: CreatePhotoDto,
  ) {
    if (!file) throw new BadRequestException("Aucune photo reçue.");
    // Le MIME est annoncé par le client : vérifier le contenu réel avant stockage.
    await assertUploadedFileSignature(
      file,
      IMAGE_FILE_KINDS,
      REJECTED_PHOTO_MESSAGE,
    );
    return this.photos.create(seniorId, user.id, file, dto);
  }

  @Get(":seniorId/photos")
  @Roles(Role.FAMILY)
  list(
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.photos.listForFamily(seniorId, user.id);
  }

  @Delete(":seniorId/photos")
  @Roles(Role.FAMILY)
  @ApiOperation({
    summary: "Supprime une ou plusieurs photos envoyées par le compte familial",
  })
  delete(
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: DeletePhotosDto,
  ) {
    return this.photos.deleteForFamily(seniorId, user.id, dto.photoIds);
  }
}

@ApiTags("Photos familiales")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Controller("photos")
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Get("me")
  @Roles(Role.SENIOR)
  listMine(@CurrentUser() user: AuthUser) {
    return this.photos.listForSenior(user.id);
  }

  @Get(":id/image")
  @Roles(Role.SENIOR, Role.FAMILY)
  @ApiProduces("image/jpeg", "image/png", "image/webp")
  async image(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const { photo, stream } = await this.photos.openForUser(id, user);
    return new StreamableFile(stream, {
      type: photo.mimeType,
      disposition: "inline",
      length: photo.fileSizeBytes,
    });
  }

  @Put(":id/like")
  @Roles(Role.SENIOR)
  like(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.photos.setLiked(id, user.id, true);
  }

  @Delete(":id/like")
  @Roles(Role.SENIOR)
  unlike(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.photos.setLiked(id, user.id, false);
  }
}
