import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { Specialist } from "./specialist.entity";
import { SpecialistsController } from "./specialists.controller";
import { SpecialistsService } from "./specialists.service";

@Module({
  imports: [TypeOrmModule.forFeature([Specialist]), LinksModule],
  controllers: [SpecialistsController],
  providers: [SpecialistsService],
})
export class SpecialistsModule {}
