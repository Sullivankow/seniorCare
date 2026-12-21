import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
import { AUDIO_FILE_KINDS, AUDIO_MIME_TYPES } from "../common/upload/file-kind";
import { createUploadOptions } from "../common/upload/upload-options.factory";
import { assertUploadedFileSignature } from "../common/upload/validate-uploaded-file";
import { CreateVoiceMessageDto } from "./voice-message.dto";
import { VoiceMessagesService } from "./voice-messages.service";

// Même message pour le filtre MIME et le contrôle de signature : ne pas
// révéler au client lequel des deux contrôles a rejeté le fichier.
const REJECTED_AUDIO_MESSAGE = "Format audio non pris en charge.";

// Le fichier reste temporaire jusqu'à son transfert vers le stockage configuré.
const voiceUploadOptions = createUploadOptions({
  maxBytes: 5 * 1024 * 1024,
  allowedMimeTypes: AUDIO_MIME_TYPES,
  rejectedMessage: REJECTED_AUDIO_MESSAGE,
});

@ApiTags("Messages vocaux")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Controller("voice-messages")
export class VoiceMessagesController {
  constructor(private readonly voiceMessages: VoiceMessagesService) {}

  @Post()
  @Roles(Role.SENIOR)
  @UseInterceptors(
    FileInterceptor("audio", voiceUploadOptions),
    CleanupUploadInterceptor,
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["audio", "durationSeconds"],
      properties: {
        audio: { type: "string", format: "binary" },
        durationSeconds: { type: "integer", minimum: 1, maximum: 60 },
      },
    },
  })
  @ApiOperation({ summary: "Envoie un message vocal du senior à sa famille" })
  async create(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: CreateVoiceMessageDto,
  ) {
    if (!file) throw new BadRequestException("Aucun fichier audio reçu.");
    // Le MIME est annoncé par le client : vérifier le contenu réel avant stockage.
    await assertUploadedFileSignature(
      file,
      AUDIO_FILE_KINDS,
      REJECTED_AUDIO_MESSAGE,
    );
    return this.voiceMessages.create(user.id, file, dto);
  }

  @Get(":id/audio")
  @Roles(Role.SENIOR, Role.FAMILY)
  @ApiProduces("audio/mp4", "audio/webm")
  @ApiOperation({
    summary: "Lit un message vocal après vérification des droits",
  })
  async audio(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const { message, stream } = await this.voiceMessages.openForUser(id, user);
    return new StreamableFile(stream, {
      type: message.mimeType,
      disposition: "inline",
      length: message.fileSizeBytes,
    });
  }
}

@ApiTags("Messages vocaux")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PremiumAccessGuard)
@Roles(Role.FAMILY)
@Controller("family/seniors")
export class FamilyVoiceMessagesController {
  constructor(private readonly voiceMessages: VoiceMessagesService) {}

  @Get(":seniorId/voice-messages")
  @ApiOperation({
    summary: "Liste les 50 derniers messages vocaux d’un senior lié",
  })
  list(
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.voiceMessages.listForFamily(seniorId, user.id);
  }

  @Delete(":seniorId/voice-messages/:id")
  @ApiOperation({ summary: "Supprime un message vocal d’un senior lié" })
  delete(
    @Param("seniorId", ParseUUIDPipe) seniorId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.voiceMessages.deleteForFamily(seniorId, id, user.id);
  }
}
