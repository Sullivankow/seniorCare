import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { ConfigService } from "@nestjs/config";
import { timingSafeEqual } from "node:crypto";
import { Role } from "../common/role.enum";
import { hasPremiumAccess, isBetaAccessActive } from "../common/premium-access";
import { resolvePlan } from "../common/subscription-plans";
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
    // Défense en profondeur : même si la validation du DTO était contournée,
    // l'inscription publique ne doit jamais produire un compte administrateur.
    if (dto.role !== Role.SENIOR && dto.role !== Role.FAMILY) {
      throw new BadRequestException("Rôle de compte invalide pour l'inscription.");
    }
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
    await this.audit.record({ actorId: user.id, action: "ACCOUNT_REGISTERED", category: "Comptes", description: `Création du compte ${user.role === Role.SENIOR ? "senior" : "famille"}.`, targetType: "user", targetId: user.id, details: { role: user.role } });
    return this.buildResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithPassword(dto.email);
    // Message volontairement identique dans les 2 cas (ne pas révéler si l'e-mail existe)
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash)) || !user.isActive) {
      throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    }
    if (user.role !== Role.ADMIN) {
      const roleLabel = user.role === Role.SENIOR ? "senior" : "famille";
      await this.audit.record({ actorId: user.id, action: "LOGIN", category: "Accès", description: `Connexion ${roleLabel} réussie.`, targetType: "user", targetId: user.id, details: { role: user.role } });
    }
    return this.buildResponse(user);
  }

  /** La création admin est fermée sans secret serveur dédié et distinct du mot de passe. */
  async registerAdmin(dto: { fullName: string; email: string; password: string }, registrationKey?: string) {
    const expectedKey = this.config.get<string>("ADMIN_REGISTRATION_KEY");
    const providedBytes = Buffer.from(registrationKey ?? "");
    const expectedBytes = Buffer.from(expectedKey ?? "");
    // Comparaison à temps constant et message unique : impossible de distinguer
    // une clé absente, une clé erronée ou un serveur non configuré.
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
    await this.audit.record({ actorId: user.id, action: "ACCOUNT_REGISTERED", category: "Comptes", description: "Création d’un compte administrateur.", targetType: "user", targetId: user.id, details: { role: Role.ADMIN } });
    return this.buildResponse(user);
  }

  async loginAdmin(dto: LoginDto) {
    const result = await this.login(dto);
    if (result.user.role !== Role.ADMIN) throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    await this.audit.record({ actorId: result.user.id, action: "LOGIN", category: "Accès", description: "Connexion administrateur réussie.", targetType: "user", targetId: result.user.id, details: { role: Role.ADMIN } });
    return result;
  }

  async logoutAdmin(userId: string) {
    await this.audit.record({ actorId: userId, action: "LOGOUT", category: "Accès", description: "Déconnexion administrateur.", targetType: "user", targetId: userId, details: { role: Role.ADMIN } });
    await this.users.revokeSessions(userId);
    return { loggedOut: true };
  }

  async logoutMember(userId: string, role: Role) {
    await this.audit.record({ actorId: userId, action: "LOGOUT", category: "Accès", description: `Déconnexion ${role === Role.SENIOR ? "senior" : "famille"}.`, targetType: "user", targetId: userId, details: { role } });
    // Comme pour l'admin : un jeton volé ne doit plus servir après déconnexion.
    await this.users.revokeSessions(userId);
    return { loggedOut: true };
  }

  /** Réponse commune : token + profil public (sans le hash). */
  private buildResponse(user: User) {
    const betaIsActive = isBetaAccessActive(user.isBetaTester, user.betaAccessExpiresAt);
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
        isBetaTester: betaIsActive,
        betaAccessExpiresAt: user.betaAccessExpiresAt,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionPlan: user.subscriptionPlan,
        effectivePlan: resolvePlan(user),
        premiumAccess: hasPremiumAccess(user.isBetaTester, user.betaAccessExpiresAt, user.subscriptionStatus),
      },
    };
  }
}
