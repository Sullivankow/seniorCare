import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PushNotificationsController } from "./push-notifications.controller";
import { PushToken } from "./push-token.entity";
import { PushNotificationsService } from "./push-notifications.service";

@Module({
  imports: [TypeOrmModule.forFeature([PushToken])],
  controllers: [PushNotificationsController],
  providers: [PushNotificationsService],
  exports: [PushNotificationsService],
})
export class PushNotificationsModule {}
