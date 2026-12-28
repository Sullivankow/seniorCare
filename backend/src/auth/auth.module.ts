import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule, JwtModuleOptions } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { UsersModule } from "../users/users.module";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { AdminAuthController } from "./admin-auth.controller";
import { JwtStrategy } from "./jwt.strategy";
import { PasswordResetService } from "./password-reset.service";
import { RateLimitModule } from "../common/rate-limit.module";
import { AdminSessionsModule } from "./admin-sessions.module";
import { BillingModeModule } from "../billing/billing-mode.module";

/** Configure les jetons partagés par les routes HTTP et la passerelle Socket.IO. */
@Module({
  imports: [
    UsersModule,
    RateLimitModule,
    AdminSessionsModule,
    BillingModeModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: config.get("JWT_EXPIRES_IN", "7d") as NonNullable<
            JwtModuleOptions["signOptions"]
          >["expiresIn"],
        },
      }),
    }),
  ],
  providers: [AuthService, JwtStrategy, PasswordResetService],
  controllers: [AuthController, AdminAuthController],
  exports: [JwtModule], // réutilisé par la passerelle temps réel pour vérifier les tokens
})
export class AuthModule {}
