import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule, JwtModuleOptions } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { UsersModule } from "../users/users.module";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { JwtStrategy } from "./jwt.strategy";
import { PasswordResetService } from "./password-reset.service";

/** Configure les jetons partagés par les routes HTTP et la passerelle Socket.IO. */
@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: config.get("JWT_EXPIRES_IN", "30d") as NonNullable<
            JwtModuleOptions["signOptions"]
          >["expiresIn"],
        },
      }),
    }),
  ],
  providers: [AuthService, JwtStrategy, PasswordResetService],
  controllers: [AuthController],
  exports: [JwtModule], // réutilisé par la passerelle temps réel pour vérifier les tokens
})
export class AuthModule {}
