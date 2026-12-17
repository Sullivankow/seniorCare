import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { ConfigService } from "@nestjs/config";
import { timingSafeEqual } from "node:crypto";
import { Role } from "../common/role.enum";
import { UsersService } from "../users/users.service";
import { User } from "../users/user.entity";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { AuditService } from "../audit/audit.service";

// Incrémenter ces versions lorsque le contenu des documents juridiques change.
const TERMS_VERSION = "1.0";
const PRIVACY_POLICY_VERSION = "1.0";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException("Un compte existe déjà avec cet e-mail.");
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const consentedAt = new Date();
    const user = await this.users.create({
      fullName: dto.fullName,
      email: dto.email,
      phone: dto.phone,
      passwordHash,
      role: dto.role,
      termsAcceptedAt: consentedAt,
      termsVersion: TERMS_VERSION,
      privacyPolicyAcceptedAt: consentedAt,
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
    });
    return this.buildResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithPassword(dto.email);
    // Message volontairement identique dans les 2 cas (ne pas révéler si l'e-mail existe)
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash)) || !user.isActive) {
      throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    }
    return this.buildResponse(user);
  }

  /** La création admin est fermée sans secret serveur dédié et distinct du mot de passe. */
  async registerAdmin(dto: { fullName: string; email: string; password: string }, registrationKey?: string) {
    const expectedKey = this.config.get<string>("ADMIN_REGISTRATION_KEY");
    const providedBytes = Buffer.from(registrationKey ?? "");
    const expectedBytes = Buffer.from(expectedKey ?? "");
    if (!expectedKey || !registrationKey || providedBytes.length !== expectedBytes.length ||
      !timingSafeEqual(providedBytes, expectedBytes)) {
      throw new UnauthorizedException("Clé de création administrateur invalide.");
    }
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException("Un compte existe déjà avec cet e-mail.");
    }
    const acceptedAt = new Date();
    const user = await this.users.create({
      fullName: dto.fullName.trim(), email: dto.email.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(dto.password, 12), role: Role.ADMIN,
      termsAcceptedAt: acceptedAt, termsVersion: TERMS_VERSION,
      privacyPolicyAcceptedAt: acceptedAt, privacyPolicyVersion: PRIVACY_POLICY_VERSION,
    });
    return this.buildResponse(user);
  }

  async loginAdmin(dto: LoginDto) {
    const result = await this.login(dto);
    if (result.user.role !== Role.ADMIN) throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    await this.audit.record({ actorId: result.user.id, action: "ADMIN_LOGIN", category: "Accès", description: "Connexion administrateur réussie." });
    return result;
  }

  async logoutAdmin(userId: string) {
    await this.audit.record({ actorId: userId, action: "ADMIN_LOGOUT", category: "Accès", description: "Déconnexion administrateur." });
    await this.users.revokeSessions(userId);
    return { loggedOut: true };
  }

  /** Réponse commune : token + profil public (sans le hash). */
  private buildResponse(user: User) {
    const accessToken = this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });
    return {
      accessToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        inviteCode: user.inviteCode,
        inviteCodeExpiresAt: user.inviteCodeExpiresAt,
        phone: user.phone,
        profilePhotoUpdatedAt: user.profilePhotoUpdatedAt,
      },
    };
  }
}
