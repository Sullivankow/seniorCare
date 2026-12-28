import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService, JwtSignOptions } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { ConfigService } from "@nestjs/config";
import { timingSafeEqual } from "node:crypto";
import { Role } from "../common/role.enum";
import { isBetaAccessActive } from "../common/premium-access";
import { UsersService } from "../users/users.service";
import { User } from "../users/user.entity";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { AuditService } from "../audit/audit.service";
import { AdminSessionsService, AdminSessionMetadata } from "./admin-sessions.service";
import { BillingModeService } from "../billing/billing-mode.service";
import { resolveAuthDurations } from "./session-duration";

// Incrémenter ces versions lorsque le contenu des documents juridiques change.
// 2.0 : premier pack légal complet (CGU, mentions, confidentialité) remplaçant les stubs 1.0.
const TERMS_VERSION = "2.0";
const PRIVACY_POLICY_VERSION = "2.0";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly adminSessions: AdminSessionsService,
    private readonly billing: BillingModeService,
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
    const user = await this.validateCredentials(dto);
    if (user.role !== Role.ADMIN) {
      const roleLabel = user.role === Role.SENIOR ? "senior" : "famille";
      await this.audit.record({ actorId: user.id, action: "LOGIN", category: "Accès", description: `Connexion ${roleLabel} réussie.`, targetType: "user", targetId: user.id, details: { role: user.role } });
    }
    return this.buildResponse(user);
  }

  /** Vérification partagée : message unique, quel que soit le motif (compte, mot de passe, activation). */
  private async validateCredentials(dto: LoginDto): Promise<User> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    // Message volontairement identique dans tous les cas (ne pas révéler si l'e-mail existe)
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash)) || !user.isActive) {
      throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    }
    return user;
  }

  /** La création admin est fermée sans secret serveur dédié et distinct du mot de passe. */
  async registerAdmin(dto: { fullName: string; email: string; password: string }, registrationKey?: string, meta: AdminSessionMetadata = {}) {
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
    return this.buildAdminResponse(user, meta);
  }

  async loginAdmin(dto: LoginDto, meta: AdminSessionMetadata = {}) {
    const user = await this.validateCredentials(dto);
    // Même message qu'un mauvais mot de passe : la route admin ne révèle pas les comptes membres.
    if (user.role !== Role.ADMIN) throw new UnauthorizedException("E-mail ou mot de passe incorrect.");
    const result = await this.buildAdminResponse(user, meta);
    await this.audit.record({ actorId: user.id, action: "LOGIN", category: "Accès", description: "Connexion administrateur réussie.", targetType: "user", targetId: user.id, details: { role: Role.ADMIN } });
    return result;
  }

  /** Déconnexion ciblée : seule la session courante est révoquée, les autres survivent. */
  async logoutAdmin(userId: string, sessionId?: string) {
    if (sessionId) {
      await this.adminSessions.revoke(userId, sessionId);
      await this.users.disconnectUserSession(userId, sessionId);
    } else {
      // Jeton émis avant le suivi par session : révocation globale par prudence.
      await this.users.revokeSessions(userId);
    }
    await this.audit.record({ actorId: userId, action: "LOGOUT", category: "Accès", description: "Déconnexion administrateur.", targetType: "user", targetId: userId, details: { role: Role.ADMIN } });
    return { loggedOut: true };
  }

  /** Déconnexion totale : toutes les sessions du compte (vol ou partage suspecté). */
  async logoutAdminAll(userId: string) {
    await this.adminSessions.revokeAll(userId);
    await this.users.revokeSessions(userId);
    await this.audit.record({ actorId: userId, action: "LOGOUT_ALL", category: "Accès", description: "Déconnexion administrateur (toutes les sessions).", targetType: "user", targetId: userId, details: { role: Role.ADMIN, scope: "all" } });
    return { loggedOut: true };
  }

  async listAdminSessions(userId: string, currentSessionId?: string) {
    const sessions = await this.adminSessions.listActive(userId);
    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      ip: session.ip,
      userAgent: session.userAgent,
      current: session.id === currentSessionId,
    }));
  }

  async revokeAdminSession(userId: string, sessionId: string) {
    const revoked = await this.adminSessions.revoke(userId, sessionId);
    if (!revoked) throw new NotFoundException("Session administrateur introuvable.");
    await this.users.disconnectUserSession(userId, sessionId);
    await this.audit.record({ actorId: userId, action: "SESSION_REVOKED", category: "Accès", description: "Révocation d'une session administrateur.", targetType: "admin-session", targetId: sessionId, details: { role: Role.ADMIN } });
    return { revoked: true };
  }

  async logoutMember(userId: string, role: Role) {
    await this.audit.record({ actorId: userId, action: "LOGOUT", category: "Accès", description: `Déconnexion ${role === Role.SENIOR ? "senior" : "famille"}.`, targetType: "user", targetId: userId, details: { role } });
    // Comme pour l'admin : un jeton volé ne doit plus servir après déconnexion.
    await this.users.revokeSessions(userId);
    return { loggedOut: true };
  }

  /** Jeton membre (mobile) : durée longue, révocation globale par `sessionVersion`. */
  private async buildResponse(user: User) {
    const { memberExpiresIn } = resolveAuthDurations(this.config);
    return this.signResponse(user, { expiresIn: memberExpiresIn });
  }

  /** Jeton console : durée courte et session suivie (`jti`) pour une révocation ciblée. */
  private async buildAdminResponse(user: User, meta: AdminSessionMetadata = {}) {
    const { adminExpiresIn, adminMs } = resolveAuthDurations(this.config);
    const session = await this.adminSessions.create({
      adminId: user.id,
      expiresAt: new Date(Date.now() + adminMs),
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return this.signResponse(user, { expiresIn: adminExpiresIn, jwtid: session.id });
  }

  /** Réponse commune : token + profil public (sans le hash). */
  private async signResponse(user: User, signOptions: { expiresIn: string; jwtid?: string }) {
    const betaIsActive = isBetaAccessActive(user.isBetaTester, user.betaAccessExpiresAt);
    const accessToken = this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    }, {
      // Durée déjà validée par resolveAuthDurations ; même cast que JwtModule.
      expiresIn: signOptions.expiresIn as JwtSignOptions["expiresIn"],
      // jsonwebtoken rejette un `jwtid: undefined` explicite : ne l'envoyer que pour l'admin.
      ...(signOptions.jwtid ? { jwtid: signOptions.jwtid } : {}),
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
        effectivePlan: await this.billing.effectivePlanOf(user),
        premiumAccess: await this.billing.effectivePremiumAccess(user),
      },
    };
  }
}
