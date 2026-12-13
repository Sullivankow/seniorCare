import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { In, Repository } from "typeorm";
import { Role } from "../common/role.enum";
import { LinksService } from "../links/links.service";
import { AuthUser } from "../common/current-user.decorator";
import { Prescription } from "./prescription.entity";
import { PrescriptionStorageService } from "./prescription-storage.service";

@Injectable()
export class PrescriptionsService {
  constructor(
    @InjectRepository(Prescription) private readonly repo: Repository<Prescription>,
    private readonly storage: PrescriptionStorageService,
    private readonly links: LinksService,
  ) {}

  async create(seniorId: string, familyId: string, file: Express.Multer.File, title: string, renewalDate?: string | null) {
    await this.links.assertLinked(familyId, seniorId);
    const id = randomUUID();
    const extension = file.mimetype === "application/pdf" ? "pdf" : file.mimetype.split("/")[1];
    const storageKey = `${seniorId}/${id}.${extension}`;
    await this.storage.store(file.path, storageKey, file.mimetype, file.size);
    try {
      return await this.repo.save(this.repo.create({
        id, seniorId, uploadedByFamilyId: familyId,
        title: title.trim().slice(0, 180) || "Ordonnance",
        storageKey, mimeType: file.mimetype, fileSizeBytes: file.size,
        renewalDate: renewalDate && /^\d{4}-\d{2}-\d{2}$/.test(renewalDate) ? renewalDate : null,
      }));
    } catch (error) {
      await this.storage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async list(seniorId: string, user: AuthUser) {
    await this.assertAccess(seniorId, user);
    return this.repo.find({ where: { seniorId }, order: { createdAt: "DESC" }, take: 100 });
  }

  async open(id: string, user: AuthUser) {
    const document = await this.repo.findOneBy({ id });
    if (!document) throw new NotFoundException("Ordonnance introuvable.");
    await this.assertAccess(document.seniorId, user);
    return { document, stream: await this.storage.open(document.storageKey, "Ordonnance introuvable.") };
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

  private assertAccess(seniorId: string, user: AuthUser) {
    if (user.role === Role.SENIOR) {
      if (user.id !== seniorId) throw new ForbiddenException();
      return Promise.resolve();
    }
    return this.links.assertLinked(user.id, seniorId);
  }
}
