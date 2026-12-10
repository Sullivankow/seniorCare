import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { CreateMedicationDto } from "./dto/create-medication.dto";
import { Medication } from "./medication.entity";

@Injectable()
export class MedicationsService {
  constructor(
    @InjectRepository(Medication) private readonly medications: Repository<Medication>,
    private readonly links: LinksService,
  ) {}

  async list(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    return this.medications.find({ where: { seniorId }, order: { name: "ASC" } });
  }

  async create(familyId: string, seniorId: string, dto: CreateMedicationDto) {
    await this.links.assertLinked(familyId, seniorId);
    const times = [...new Set(dto.times)].sort();
    return this.medications.save(this.medications.create({
      seniorId, createdBy: familyId, name: dto.name, dosage: dto.dosage,
      times, instructions: dto.instructions || null,
    }));
  }

  async update(familyId: string, seniorId: string, medicationId: string, dto: CreateMedicationDto) {
    await this.links.assertLinked(familyId, seniorId);
    const medication = await this.medications.findOneBy({ id: medicationId, seniorId });
    if (!medication) throw new NotFoundException("Médicament introuvable.");
    medication.name = dto.name;
    medication.dosage = dto.dosage;
    medication.times = [...new Set(dto.times)].sort();
    medication.instructions = dto.instructions || null;
    return this.medications.save(medication);
  }

  async delete(familyId: string, seniorId: string, medicationId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const result = await this.medications.delete({ id: medicationId, seniorId });
    if (!result.affected) throw new NotFoundException("Médicament introuvable.");
    return { deleted: true };
  }
}
