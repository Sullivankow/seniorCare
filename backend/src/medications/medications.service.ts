import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Between, Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { CreateMedicationDto } from "./dto/create-medication.dto";
import { Medication, MedicationIntake } from "./medication.entity";

@Injectable()
export class MedicationsService {
  constructor(
    @InjectRepository(Medication) private readonly medications: Repository<Medication>,
    @InjectRepository(MedicationIntake) private readonly intakes: Repository<MedicationIntake>,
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
    // Pas de FK entre les tables : nettoyer les confirmations explicitement.
    await this.intakes.delete({ medicationId });
    return { deleted: true };
  }

  /** Le senior ne voit que son planning et les confirmations du jour courant. */
  async listForSenior(seniorId: string, date: string, throughDate = date) {
    const from = new Date(`${date}T00:00:00.000Z`);
    const through = new Date(`${throughDate}T00:00:00.000Z`);
    if (!isValidDateKey(date, from) || !isValidDateKey(throughDate, through) || through < from || through.getTime() - from.getTime() > 31 * 86400000) {
      throw new BadRequestException("Période de consultation invalide.");
    }
    const [medications, intakes] = await Promise.all([
      this.medications.find({ where: { seniorId }, order: { name: "ASC" } }),
      this.intakes.find({ where: { seniorId, scheduledDate: Between(date, throughDate) } }),
    ]);
    return { medications, taken: intakes.map(({ medicationId, scheduledDate, scheduledTime, takenAt }) => ({ medicationId, scheduledDate, scheduledTime, takenAt })) };
  }

  /** Unique DB constraint rend le bouton sûr aux doubles appuis et aux retries réseau. */
  async markTaken(seniorId: string, medicationId: string, date: string, time: string) {
    if (!isValidDateKey(date, new Date(`${date}T00:00:00.000Z`)) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new BadRequestException("Date ou horaire de prise invalide.");
    }
    const medication = await this.medications.findOneBy({ id: medicationId, seniorId });
    if (!medication) throw new NotFoundException("Médicament introuvable.");
    if (!medication.times.includes(time)) throw new BadRequestException("Cet horaire ne fait pas partie du traitement.");
    await this.intakes.upsert({ seniorId, medicationId, scheduledDate: date, scheduledTime: time }, ["medicationId", "scheduledDate", "scheduledTime"]);
    return { taken: true, medicationId, scheduledDate: date, scheduledTime: time };
  }
}

function isValidDateKey(value: string, parsed: Date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
