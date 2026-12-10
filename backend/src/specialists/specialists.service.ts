import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { SaveSpecialistDto } from "./dto/save-specialist.dto";
import { Specialist } from "./specialist.entity";

@Injectable()
export class SpecialistsService {
  constructor(
    @InjectRepository(Specialist) private readonly specialists: Repository<Specialist>,
    private readonly links: LinksService,
  ) {}

  async list(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.specialists.find({ where: { seniorId }, order: { specialty: "ASC", fullName: "ASC" } });
  }

  async create(familyId: string, seniorId: string, dto: SaveSpecialistDto) {
    await this.links.assertLinked(familyId, seniorId);
    return this.specialists.save(this.specialists.create({ ...this.normalize(dto), seniorId, createdBy: familyId }));
  }

  async update(familyId: string, seniorId: string, id: string, dto: SaveSpecialistDto) {
    await this.links.assertLinked(familyId, seniorId);
    const specialist = await this.specialists.findOneBy({ id, seniorId });
    if (!specialist) throw new NotFoundException("Spécialiste introuvable.");
    Object.assign(specialist, this.normalize(dto));
    return this.specialists.save(specialist);
  }

  async delete(familyId: string, seniorId: string, id: string) {
    await this.links.assertLinked(familyId, seniorId);
    const result = await this.specialists.delete({ id, seniorId });
    if (!result.affected) throw new NotFoundException("Spécialiste introuvable.");
    return { deleted: true };
  }

  /** Convertit les chaînes vides en null pour garder des données cohérentes. */
  private normalize(dto: SaveSpecialistDto) {
    return {
      fullName: dto.fullName.trim(), specialty: dto.specialty.trim(),
      phone: dto.phone?.trim() || null, email: dto.email?.trim() || null,
      address: dto.address?.trim() || null, clinicName: dto.clinicName?.trim() || null,
      notes: dto.notes?.trim() || null,
    };
  }
}
