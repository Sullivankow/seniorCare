import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { LinksService } from "../links/links.service";
import { SaveHealthProfileDto } from "./dto/save-health-profile.dto";
import { HealthProfile } from "./health-profile.entity";

const PROFILE_FIELDS = [
  "birthDate", "heightCm", "weightKg", "bloodType", "allergies", "conditions",
  "medicalNotes", "mobilityNeeds", "communicationNeeds", "emergencyInstructions",
  "emergencyContactName", "emergencyContactPhone", "insuranceProvider", "insuranceNumber",
] as const;

@Injectable()
export class HealthProfileService {
  constructor(
    @InjectRepository(HealthProfile) private readonly profiles: Repository<HealthProfile>,
    private readonly links: LinksService,
  ) {}

  async get(familyId: string, seniorId: string) {
    await this.links.assertLinked(familyId, seniorId);
    const profile = await this.profiles.findOneBy({ seniorId });
    // Renvoyer une fiche vide simplifie le formulaire du premier enregistrement.
    return profile ?? this.profiles.create({ seniorId, updatedBy: familyId });
  }

  async save(familyId: string, seniorId: string, dto: SaveHealthProfileDto) {
    await this.links.assertLinked(familyId, seniorId);
    if (dto.birthDate && new Date(dto.birthDate) > new Date()) {
      throw new BadRequestException("La date de naissance ne peut pas être dans le futur.");
    }
    const profile = await this.profiles.findOneBy({ seniorId })
      ?? this.profiles.create({ seniorId });

    // Ne modifie que les propriétés fournies; null permet d'effacer un champ.
    for (const field of PROFILE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(dto, field)) {
        (profile as unknown as Record<string, unknown>)[field] = dto[field] ?? null;
      }
    }
    profile.updatedBy = familyId;
    return this.profiles.save(profile);
  }
}
