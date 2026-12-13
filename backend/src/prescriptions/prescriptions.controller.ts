import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { AuthUser, CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Role } from "../common/role.enum";
import { Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";
import { PrescriptionsService } from "./prescriptions.service";

const acceptedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const uploadOptions = {
  storage: diskStorage({ destination: tmpdir(), filename: (_req: unknown, _file: unknown, cb: (error: Error | null, name: string) => void) => cb(null, `${randomUUID()}.upload`) }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req: unknown, file: { mimetype: string }, cb: (error: Error | null, accept: boolean) => void) => {
    if (!acceptedTypes.has(file.mimetype)) return cb(new BadRequestException("Choisissez un PDF ou une image JPEG, PNG ou WEBP."), false);
    cb(null, true);
  },
};

@ApiTags("Ordonnances")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("family/seniors/:seniorId/prescriptions")
export class PrescriptionsController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  @Post()
  @Roles(Role.FAMILY)
  @UseInterceptors(FileInterceptor("document", uploadOptions))
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", required: ["document"], properties: { document: { type: "string", format: "binary" }, title: { type: "string", maxLength: 180 } } } })
  @ApiOperation({ summary: "Enregistre une ordonnance pour un senior lié" })
  async create(@Param("seniorId", ParseUUIDPipe) seniorId: string, @CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File | undefined, @Body("title") title = "Ordonnance", @Body("renewalDate") renewalDate?: string) {
    if (!file) throw new BadRequestException("Choisissez une ordonnance à enregistrer.");
    try { return await this.prescriptions.create(seniorId, user.id, file, title, renewalDate); }
    finally { await rm(file.path, { force: true }).catch(() => undefined); }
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
