import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { Medication } from "./medication.entity";
import { MedicationsController } from "./medications.controller";
import { MedicationsService } from "./medications.service";

@Module({
  imports: [TypeOrmModule.forFeature([Medication]), LinksModule],
  controllers: [MedicationsController],
  providers: [MedicationsService],
})
export class MedicationsModule {}
