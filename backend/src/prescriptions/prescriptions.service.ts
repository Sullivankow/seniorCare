import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { In, Repository } from "typeorm";
import { Role } from "../common/role.enum";
import { LinksService } from "../links/links.service";
import { AuthUser } from "../common/current-user.decorator";
import { Prescription } from "./prescription.entity";
import { PrescriptionStorageService } from "./prescription-storage.service";
import { StorageQuotaService } from "../storage-quota/storage-quota.service";

export type PrescriptionSummary = Pick<
  Prescription,
  "id" | "seniorId" | "title" | "mimeType" | "fileSizeBytes" | "renewalDate" | "createdAt"
>;

/** Extensions déduites d'une liste blanche : le découpage du MIME serait corruptible. */
const DOCUMENT_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

@Injectable()
export class PrescriptionsService {
  constructor(
    @InjectRepository(Prescription) private readonly repo: Repository<Prescription>,
    private readonly storage: PrescriptionStorageService,
    private readonly links: LinksService,
    private readonly quota: StorageQuotaService,
  ) {}

  async create(seniorId: string, familyId: string, file: Express.Multer.File, title: string, renewalDate?: string | null) {
    await this.links.assertLinked(familyId, seniorId);
    await this.quota.assertFits(seniorId, file.size);
    const id = randomUUID();
    const extension = DOCUMENT_EXTENSIONS[file.mimetype];
    // Inatteignable : le contrôleur ne laisse passer que DOCUMENT_MIME_TYPES (filtre + signature).
    if (!extension) throw new BadRequestException("Format de document non pris en charge.");
    const storageKey = `${seniorId}/${id}.${extension}`;
    await this.storage.store(file.path, storageKey, file.mimetype, file.size);
    try {
      const saved = await this.repo.save(this.repo.create({
        id, seniorId, uploadedByFamilyId: familyId,
        title: title.trim().slice(0, 180) || "Ordonnance",
        storageKey, mimeType: file.mimetype, fileSizeBytes: file.size,
        renewalDate: renewalDate && /^\d{4}-\d{2}-\d{2}$/.test(renewalDate) ? renewalDate : null,
      }));
      return this.toSummary(saved);
    } catch (error) {
      await this.storage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async list(seniorId: string, user: AuthUser) {
    await this.assertAccess(seniorId, user);
    const documents = await this.repo.find({ where: { seniorId }, order: { createdAt: "DESC" }, take: 100 });
    return documents.map((document) => this.toSummary(document));
  }

  /** Lecture du dossier partagé : le senior lit ses ordonnances, la famille liée aussi. */
  async open(id: string, user: AuthUser) {
    const document = await this.repo.findOneBy({ id });
    if (!document) throw new NotFoundException("Ordonnance introuvable.");
    await this.assertAccess(document.seniorId, user);
    return { document: this.toSummary(document), stream: await this.storage.open(document.storageKey, "Ordonnance introuvable.") };
  }

  async delete(seniorId: string, familyId: string, ids: string[]) {
    await this.links.assertLinked(familyId, seniorId);
    const uniqueIds = [...new Set(ids)];
    const documents = await this.repo.find({ where: { id: In(uniqueIds), seniorId, uploadedByFamilyId: familyId } });
    if (documents.length !== uniqueIds.length) throw new ForbiddenException("Vous ne pouvez supprimer que les ordonnances que vous avez ajoutées.");
    await Promise.all(documents.map((document) => this.storage.remove(document.storageKey)));
    await this.repo.delete({ id: In(uniqueIds), seniorId, uploadedByFamilyId: familyId });
    return { deletedIds: uniqueIds };
  }

  private toSummary(document: Prescription): PrescriptionSummary {
    // Ne jamais exposer la clé de stockage ni l'identifiant interne de l'expéditeur.
    const {
      storageKey: _storageKey,
      uploadedByFamilyId: _uploadedByFamilyId,
      ...summary
    } = document;
    return summary;
  }

  private assertAccess(seniorId: string, user: AuthUser) {
    if (user.role === Role.SENIOR) {
      if (user.id !== seniorId) throw new ForbiddenException();
      return Promise.resolve();
    }
    return this.links.assertLinked(user.id, seniorId);
  }
}
