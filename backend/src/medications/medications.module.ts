import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { Medication, MedicationIntake } from "./medication.entity";
import { MedicationsController, SeniorMedicationsController } from "./medications.controller";
import { MedicationsService } from "./medications.service";

@Module({
  imports: [TypeOrmModule.forFeature([Medication, MedicationIntake]), LinksModule],
  controllers: [MedicationsController, SeniorMedicationsController],
  providers: [MedicationsService],
})
export class MedicationsModule {}
