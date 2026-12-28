import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { RequirePlan } from "../common/premium-access.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { CleanupUploadInterceptor } from "../common/upload/cleanup-upload.interceptor";
import { DOCUMENT_FILE_KINDS, DOCUMENT_MIME_TYPES } from "../common/upload/file-kind";
import { createUploadOptions } from "../common/upload/upload-options.factory";
import { assertUploadedFileSignature } from "../common/upload/validate-uploaded-file";
import { CreatePrescriptionDto } from "./dto/create-prescription.dto";
import { PrescriptionsService } from "./prescriptions.service";

// Même message pour le filtre MIME et le contrôle de signature : ne pas révéler au client lequel des deux contrôles a rejeté le fichier.
const REJECTED_DOCUMENT_MESSAGE = "Choisissez un PDF ou une image JPEG, PNG ou WEBP.";
const uploadOptions = createUploadOptions({ maxBytes: 20 * 1024 * 1024, allowedMimeTypes: DOCUMENT_MIME_TYPES, rejectedMessage: REJECTED_DOCUMENT_MESSAGE });

@ApiTags("Ordonnances")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, RequirePlan("FAMILLE_PLUS"))
@Controller("family/seniors/:seniorId/prescriptions")
export class PrescriptionsController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  @Post()
  @Roles(Role.FAMILY)
  @UseInterceptors(FileInterceptor("document", uploadOptions), CleanupUploadInterceptor)
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", required: ["document"], properties: { document: { type: "string", format: "binary" }, title: { type: "string", maxLength: 180 }, renewalDate: { type: "string", example: "2026-03-15" } } } })
  @ApiOperation({ summary: "Enregistre une ordonnance pour un senior lié" })
  async create(@Param("seniorId", ParseUUIDPipe) seniorId: string, @CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File | undefined, @Body() dto: CreatePrescriptionDto) {
    if (!file) throw new BadRequestException("Choisissez une ordonnance à enregistrer.");
    // Le MIME est annoncé par le client : vérifier le contenu réel avant stockage.
    await assertUploadedFileSignature(file, DOCUMENT_FILE_KINDS, REJECTED_DOCUMENT_MESSAGE);
    return this.prescriptions.create(seniorId, user.id, file, dto.title ?? "Ordonnance", dto.renewalDate);
  }

  @Get()
  @Roles(Role.FAMILY, Role.SENIOR)
  list(@Param("seniorId", ParseUUIDPipe) seniorId: string, @CurrentUser() user: AuthUser) {
    return this.prescriptions.list(seniorId, user);
  }

  @Get(":id/file")
  @Roles(Role.FAMILY, Role.SENIOR)
  async open(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    const { document, stream } = await this.prescriptions.open(id, user);
    return new StreamableFile(stream, { type: document.mimeType, disposition: `inline; filename="${document.id}.${document.mimeType === "application/pdf" ? "pdf" : "img"}"` });
  }

  @Delete(":id")
  @Roles(Role.FAMILY)
  delete(@Param("seniorId", ParseUUIDPipe) seniorId: string, @Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.prescriptions.delete(seniorId, user.id, [id]);
  }
}
