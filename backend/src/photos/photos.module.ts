import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LinksModule } from "../links/links.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { UsersModule } from "../users/users.module";
import { PushNotificationsModule } from "../push-notifications/push-notifications.module";
import { FamilyPhoto } from "./photo.entity";
import { FamilyPhotosController, PhotosController } from "./photos.controller";
import { PhotosService } from "./photos.service";
import { PhotoStorageService } from "./photo-storage.service";
import { StorageQuotaModule } from "../storage-quota/storage-quota.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([FamilyPhoto]),
    LinksModule,
    RealtimeModule,
    UsersModule,
    PushNotificationsModule,
    StorageQuotaModule,
  ],
  controllers: [FamilyPhotosController, PhotosController],
  providers: [PhotosService, PhotoStorageService],
})
export class PhotosModule {}
