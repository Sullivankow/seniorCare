import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { HealthProfile } from "./health-profile.entity";
import { HealthProfileController } from "./health-profile.controller";
import { HealthProfileService } from "./health-profile.service";

@Module({
  imports: [TypeOrmModule.forFeature([HealthProfile]), LinksModule],
  controllers: [HealthProfileController],
  providers: [HealthProfileService],
})
export class HealthProfileModule {}
