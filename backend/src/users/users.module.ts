import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "./user.entity";
import { UsersService } from "./users.service";
import { UsersController } from "./users.controller";
import { ProfileStorageService } from "./profile-storage.service";
import { PhotoStorageService } from "../photos/photo-storage.service";
import { VoiceStorageService } from "../voice-messages/voice-storage.service";
import { PrescriptionStorageService } from "../prescriptions/prescription-storage.service";
import { RealtimeModule } from "../realtime/realtime.module";
import { BillingModeModule } from "../billing/billing-mode.module";

@Module({
  imports: [TypeOrmModule.forFeature([User]), RealtimeModule, BillingModeModule],
  providers: [
    UsersService,
    ProfileStorageService,
    PhotoStorageService,
    VoiceStorageService,
    PrescriptionStorageService,
  ],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
