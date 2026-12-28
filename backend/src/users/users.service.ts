import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomInt, randomUUID } from "node:crypto";
import { DataSource, In, MoreThan, Repository } from "typeorm";
import * as bcrypt from "bcryptjs";
import { User } from "./user.entity";
import { Role } from "../common/role.enum";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ProfileStorageService } from "./profile-storage.service";
import { PhotoStorageService } from "../photos/photo-storage.service";
import { VoiceStorageService } from "../voice-messages/voice-storage.service";
import { CheckIn } from "../checkins/checkin.entity";
import { Alert } from "../alerts/alert.entity";
import { SeniorContact } from "../links/senior-contact.entity";
import { SeniorLink } from "../links/senior-link.entity";
import { VoiceMessage } from "../voice-messages/voice-message.entity";
import { FamilyPhoto } from "../photos/photo.entity";
import { Prescription } from "../prescriptions/prescription.entity";
import { PrescriptionStorageService } from "../prescriptions/prescription-storage.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { DailyItem } from "../daily-planner/daily-item.entity";
import { Medication, MedicationIntake } from "../medications/medication.entity";
import { Specialist } from "../specialists/specialist.entity";
import { HealthProfile } from "../health-profile/health-profile.entity";
import { SupportTicket } from "../support/support-ticket.entity";
import { PushToken } from "../push-notifications/push-token.entity";
import { HelpRequest } from "../help-requests/help-request.entity";
import { AuditService } from "../audit/audit.service";
import { BillingModeService } from "../billing/billing-mode.service";
import { isBetaAccessActive, type SubscriptionStatus } from "../common/premium-access";
import { type SubscriptionPlan } from "../common/subscription-plans";

const BETA_ACCESS_DURATION_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly profileStorage: ProfileStorageService,
    private readonly photoStorage: PhotoStorageService,
    private readonly voiceStorage: VoiceStorageService,
    private readonly prescriptionStorage: PrescriptionStorageService,
    private readonly realtime: RealtimeGateway,
    private readonly audit: AuditService,
    private readonly billing: BillingModeService,
  ) {}

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  /** Profil public et droits effectifs rechargés depuis le serveur, jamais depuis le cache client. */
  async getCurrentProfile(id: string) {
    const user = await this.requireUser(id);
    return this.toPublicProfile(user);
  }

  /** Révoque immédiatement tous les JWT existants lors de la déconnexion admin. */
  async revokeSessions(id: string) {
    const user = await this.requireUser(id);
    user.sessionVersion += 1;
    await this.repo.save(user);
    this.realtime.disconnectUser(id);
  }

  /** Coupe les sockets d'une seule session (logout admin ciblé, autres sessions intactes). */
  async disconnectUserSession(id: string, sessionId: string) {
    await this.realtime.disconnectUserSession(id, sessionId);
  }

  /** Modifications de compte réservées à la console admin; toute identité modifiée révoque ses sessions. */
  async updateAdminProfile(id: string, dto: UpdateProfileDto, actorId: string) {
    const user = await this.requireManagedAccount(id);
    const before = { fullName: user.fullName, email: user.email, phone: user.phone };
    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const existing = await this.findByEmail(email);
      if (existing && existing.id !== id) throw new ConflictException("Un compte existe déjà avec cet e-mail.");
      user.email = email;
    }
    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) user.phone = dto.phone?.trim() || null;
    user.sessionVersion += 1;
    let saved: User;
    try { saved = await this.repo.save(user); }
    catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException("Un compte existe déjà avec cet e-mail.");
      throw error;
    }
    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId, action: "ACCOUNT_UPDATED", category: "Comptes", description: `Modification du compte ${saved.fullName}.`, targetType: "user", targetId: id,
      details: { before, after: { fullName: saved.fullName, email: saved.email, phone: saved.phone } } });
    return this.toAdminProfile(saved);
  }

  async setAdminAccountActive(id: string, actorId: string, isActive: boolean) {
    // La console ne peut pas se verrouiller : un admin ne désactive jamais son propre compte,
    // et le dernier admin restant ne peut donc pas être neutralisé depuis l'interface.
    if (id === actorId) throw new BadRequestException("Vous ne pouvez pas désactiver votre propre compte administrateur.");
    const user = await this.requireManagedAccount(id);
    user.isActive = isActive;
    user.sessionVersion += 1;
    await this.repo.save(user);
    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId, action: isActive ? "ACCOUNT_ENABLED" : "ACCOUNT_DISABLED", category: "Comptes", description: `${isActive ? "Activation" : "Désactivation"} du compte ${user.fullName}.`, targetType: "user", targetId: id, details: { isActive } });
    return { id, isActive };
  }

  /** Active ou retire le contournement gratuit réservé aux comptes bêta. */
  async setBetaAccess(id: string, actorId: string, enabled: boolean) {
    const user = await this.requireManagedAccount(id);
    const now = new Date();
    const previousValue = isBetaAccessActive(user.isBetaTester, user.betaAccessExpiresAt, now);
    if (previousValue === enabled) {
      if (enabled || !user.isBetaTester) return this.toAdminProfile(user);
      // Nettoyer le flag historique à la première action admin après expiration.
      user.isBetaTester = false;
      user.betaAccessExpiresAt = null;
      await this.repo.save(user);
      return this.toAdminProfile(user);
    }

    user.isBetaTester = enabled;
    user.betaAccessExpiresAt = enabled
      ? new Date(now.getTime() + BETA_ACCESS_DURATION_DAYS * MS_PER_DAY)
      : null;
    await this.repo.save(user);
    await this.audit.record({
      actorId,
      action: enabled ? "BETA_ACCESS_ENABLED" : "BETA_ACCESS_DISABLED",
      category: "Comptes",
      description: `${enabled ? "Accès bêta activé pour" : "Accès bêta retiré à"} ${user.fullName}.`,
      targetType: "user",
      targetId: id,
      details: { before: previousValue, after: enabled, expiresAt: user.betaAccessExpiresAt },
    });
    return this.toAdminProfile(user);
  }

  /**
   * Attribution manuelle d'un abonnement depuis la console (avant l'intégration
   * des achats Apple/Google, puis en recours). La formule Essentiel ne se
   * souscrit pas : le retour au gratuit passe par la résiliation du statut.
   */
  async setSubscription(id: string, actorId: string, status: SubscriptionStatus, plan: SubscriptionPlan) {
    const user = await this.requireManagedAccount(id);
    const before = { status: user.subscriptionStatus, plan: user.subscriptionPlan };
    user.subscriptionStatus = status;
    user.subscriptionPlan = plan;
    await this.repo.save(user);
    await this.audit.record({
      actorId,
      action: "SUBSCRIPTION_UPDATED",
      category: "Comptes",
      description: `Abonnement de ${user.fullName} : ${status} (${plan}).`,
      targetType: "user",
      targetId: id,
      details: { before, after: { status, plan } },
    });
    return this.toAdminProfile(user);
  }

  async changeAdminManagedRole(id: string, actorId: string, role: Role) {
    if (id === actorId) throw new BadRequestException("Vous ne pouvez pas modifier votre propre rôle administrateur.");
    if (role === Role.ADMIN) throw new BadRequestException("La console ne peut pas attribuer le rôle administrateur.");
    const user = await this.requireManagedAccount(id);
    if (user.role === role) return this.toAdminProfile(user);

    // Changer un senior déjà utilisé ferait perdre l'accès à ses données de suivi; bloquer plutôt que supprimer implicitement.
    if (user.role === Role.SENIOR) {
      const [{ count }] = await this.dataSource.query(`
        SELECT (
          (SELECT count(*) FROM senior_links WHERE "seniorId" = $1 OR "familyId" = $1) +
          (SELECT count(*) FROM checkins WHERE "seniorId" = $1) +
          (SELECT count(*) FROM alerts WHERE "seniorId" = $1) +
          (SELECT count(*) FROM daily_items WHERE "seniorId" = $1) +
          (SELECT count(*) FROM family_photos WHERE "seniorId" = $1) +
          (SELECT count(*) FROM voice_messages WHERE "seniorId" = $1) +
          (SELECT count(*) FROM prescriptions WHERE "seniorId" = $1) +
          (SELECT count(*) FROM senior_contacts WHERE "seniorId" = $1) +
          (SELECT count(*) FROM health_profiles WHERE "seniorId" = $1) +
          (SELECT count(*) FROM medications WHERE "seniorId" = $1) +
          (SELECT count(*) FROM specialists WHERE "seniorId" = $1) +
          (SELECT CASE WHEN "profilePhotoKey" IS NULL THEN 0 ELSE 1 END FROM users WHERE id = $1)
        )::int AS count`, [id]);
      if (Number(count) > 0) throw new ConflictException("Ce compte senior possède déjà des données ou des proches liés. Il doit rester senior; désactivez-le si nécessaire.");
      user.inviteCode = null;
      user.inviteCodeExpiresAt = null;
    } else {
      const [{ count }] = await this.dataSource.query(`SELECT count(*)::int AS count FROM senior_links WHERE "familyId" = $1`, [id]);
      if (Number(count) > 0) throw new ConflictException("Retirez d'abord les rattachements familiaux de ce compte dans l'application.");
      user.inviteCode = await this.generateUniqueInviteCode();
      user.inviteCodeExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    user.role = role;
    user.sessionVersion += 1;
    await this.repo.save(user);
    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId, action: "ACCOUNT_ROLE_CHANGED", category: "Comptes", description: `Changement de rôle pour ${user.fullName}.`, targetType: "user", targetId: id, details: { role } });
    return this.toAdminProfile(user);
  }

  /** Suppression atomique du compte et de ses données propres, puis nettoyage best-effort des fichiers média. */
  async deleteAdminManagedAccount(id: string, actorId: string) {
    // Même invariant que la désactivation : pas d'auto-suppression, donc pas de verrouillage.
    if (id === actorId) throw new BadRequestException("Vous ne pouvez pas supprimer votre propre compte administrateur.");
    const user = await this.requireManagedAccount(id);
    const isSenior = user.role === Role.SENIOR;
    const profile = await this.findByIdWithPhoto(id);
    const files = await this.dataSource.transaction(async (manager) => {
      const photoRepo = manager.getRepository(FamilyPhoto);
      const prescriptionRepo = manager.getRepository(Prescription);
      const photoWhere = isSenior ? { seniorId: id } : { uploadedByFamilyId: id };
      const prescriptionWhere = isSenior ? { seniorId: id } : { uploadedByFamilyId: id };
      const photos = await photoRepo.find({ where: photoWhere, select: { storageKey: true } });
      const prescriptions = await prescriptionRepo.find({ where: prescriptionWhere, select: { storageKey: true } });
      await photoRepo.delete(photoWhere);
      await prescriptionRepo.delete(prescriptionWhere);
      await manager.getRepository(SupportTicket).delete({ creatorId: id });
      await manager.getRepository(PushToken).delete({ userId: id });

      if (isSenior) {
        const voiceMessages = await manager.getRepository(VoiceMessage).find({ where: { seniorId: id }, select: { storageKey: true } });
        await manager.getRepository(VoiceMessage).delete({ seniorId: id });
        await manager.getRepository(CheckIn).delete({ seniorId: id });
        await manager.getRepository(Alert).delete({ seniorId: id });
        await manager.getRepository(SeniorContact).delete({ seniorId: id });
        await manager.getRepository(SeniorLink).delete([{ seniorId: id }, { familyId: id }]);
        await manager.getRepository(DailyItem).delete({ seniorId: id });
        await manager.getRepository(Medication).delete({ seniorId: id });
        await manager.getRepository(MedicationIntake).delete({ seniorId: id });
        await manager.getRepository(Specialist).delete({ seniorId: id });
        await manager.getRepository(HealthProfile).delete({ seniorId: id });
        await manager.getRepository(HelpRequest).delete({ seniorId: id });
        await manager.getRepository(User).delete({ id });
        return { voiceKeys: voiceMessages.map(({ storageKey }) => storageKey), photoKeys: photos.map(({ storageKey }) => storageKey), prescriptionKeys: prescriptions.map(({ storageKey }) => storageKey) };
      }

      // Garder les alertes et leur historique; supprimer seulement l'attribution au compte effacé.
      await manager.getRepository(Alert).update({ resolvedById: id }, { resolvedById: null });
      await manager.getRepository(Alert).update({ handledById: id }, { handledById: null });
      await manager.getRepository(HelpRequest).delete({ familyId: id });
      await manager.getRepository(SeniorLink).delete({ familyId: id });
      await manager.getRepository(User).delete({ id });
      return { voiceKeys: [], photoKeys: photos.map(({ storageKey }) => storageKey), prescriptionKeys: prescriptions.map(({ storageKey }) => storageKey) };
    });
    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId, action: "ACCOUNT_DELETED", category: "Comptes", description: `Suppression du compte ${profile.fullName}.`, targetType: "user", targetId: id, details: { role: profile.role } });
    await Promise.all([
      ...(profile.profilePhotoKey ? [this.removeStoredFile(this.profileStorage, profile.profilePhotoKey)] : []),
      ...files.photoKeys.map((key) => this.removeStoredFile(this.photoStorage, key)),
      ...files.voiceKeys.map((key) => this.removeStoredFile(this.voiceStorage, key)),
      ...files.prescriptionKeys.map((key) => this.removeStoredFile(this.prescriptionStorage, key)),
    ]);
    return { deleted: true };
  }

  async updateProfile(id: string, dto: UpdateProfileDto) {
    const user = await this.requireUser(id);
    const before = { fullName: user.fullName, email: user.email, phone: user.phone };
    let emailChanged = false;
    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const existing = await this.findByEmail(email);
      if (existing && existing.id !== id) {
        throw new ConflictException("Un compte existe déjà avec cet e-mail.");
      }
      emailChanged = email !== user.email;
      user.email = email;
    }
    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) user.phone = dto.phone?.trim() || null;

    try {
      // L'e-mail est l'identifiant de connexion : le changer révoque les sessions,
      // comme un changement de mot de passe. Le client se reconnecte ensuite.
      if (emailChanged) user.sessionVersion += 1;
      const saved = await this.repo.save(user);
      if (emailChanged) this.realtime.disconnectUser(id);
      const after = { fullName: saved.fullName, email: saved.email, phone: saved.phone };
      if (before.fullName !== after.fullName || before.email !== after.email || before.phone !== after.phone) {
        await this.audit.record({
          actorId: id,
          action: "PROFILE_UPDATED",
          category: "Comptes",
          description: `Le profil de ${saved.fullName} a été modifié.`,
          targetType: "user",
          targetId: id,
          details: { before, after },
        });
      }
      return this.toPublicProfile(saved);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException("Un compte existe déjà avec cet e-mail.");
      }
      throw error;
    }
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.findByIdWithPassword(id);
    // Même réponse si le compte a disparu entre-temps (suppression concurrente) :
    // un attaquant authentifié n'apprend rien de plus qu'un mot de passe erroné.
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Mot de passe actuel incorrect.");
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.sessionVersion += 1;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await this.repo.save(user);
    this.realtime.disconnectUser(id);
    return { changed: true };
  }

  async updateProfilePhoto(id: string, file: Express.Multer.File) {
    const user = await this.findByIdWithPhoto(id);
    const previousKey = user.profilePhotoKey;
    let extension = "jpg";
    if (file.mimetype === "image/png") extension = "png";
    else if (file.mimetype === "image/webp") extension = "webp";
    const storageKey = `${id}/${randomUUID()}.${extension}`;
    let stored = false;

    try {
      await this.profileStorage.store(
        file.path,
        storageKey,
        file.mimetype,
        file.size,
      );
      stored = true;
      user.profilePhotoKey = storageKey;
      user.profilePhotoMimeType = file.mimetype;
      user.profilePhotoUpdatedAt = new Date();
      const saved = await this.repo.save(user);
      if (previousKey)
        await this.removeStoredFile(this.profileStorage, previousKey);
      return this.toPublicProfile(saved);
    } catch (error) {
      if (stored)
        await this.profileStorage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async openProfilePhoto(id: string) {
    const user = await this.findByIdWithPhoto(id);
    if (!user.profilePhotoKey || !user.profilePhotoMimeType) {
      throw new NotFoundException("Photo de profil introuvable.");
    }
    return {
      mimeType: user.profilePhotoMimeType,
      stream: await this.profileStorage.open(
        user.profilePhotoKey,
        "Photo de profil introuvable.",
      ),
    };
  }

  async removeProfilePhoto(id: string) {
    const user = await this.findByIdWithPhoto(id);
    const previousKey = user.profilePhotoKey;
    user.profilePhotoKey = null;
    user.profilePhotoMimeType = null;
    user.profilePhotoUpdatedAt = null;
    const saved = await this.repo.save(user);
    if (previousKey)
      await this.removeStoredFile(this.profileStorage, previousKey);
    return this.toPublicProfile(saved);
  }

  async deleteSeniorAccount(id: string, currentPassword: string) {
    const user = await this.findByIdWithPassword(id);
    // Même réponse 401 si le compte a déjà disparu : pas d'oracle d'existence.
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Mot de passe actuel incorrect.");
    }

    const files = await this.dataSource.transaction(async (manager) => {
      const photoRepo = manager.getRepository(FamilyPhoto);
      const voiceRepo = manager.getRepository(VoiceMessage);
      const prescriptionRepo = manager.getRepository(Prescription);
      const photos = await photoRepo.find({
        where: { seniorId: id },
        select: { storageKey: true },
      });
      const messages = await voiceRepo.find({
        where: { seniorId: id },
        select: { storageKey: true },
      });
      const prescriptions = await prescriptionRepo.find({
        where: { seniorId: id },
        select: { storageKey: true },
      });
      const profile = await this.findByIdWithPhoto(id);

      await photoRepo.delete({ seniorId: id });
      await voiceRepo.delete({ seniorId: id });
      await prescriptionRepo.delete({ seniorId: id });
      await manager.getRepository(CheckIn).delete({ seniorId: id });
      await manager.getRepository(Alert).delete({ seniorId: id });
      await manager.getRepository(SeniorContact).delete({ seniorId: id });
      await manager.getRepository(SeniorLink).delete([{ seniorId: id }, { familyId: id }]);
      await manager.getRepository(SupportTicket).delete({ creatorId: id });
      await manager.getRepository(PushToken).delete({ userId: id });
      await manager.getRepository(HelpRequest).delete({ seniorId: id });
      await manager.getRepository(DailyItem).delete({ seniorId: id });
      await manager.getRepository(Medication).delete({ seniorId: id });
      await manager.getRepository(MedicationIntake).delete({ seniorId: id });
      await manager.getRepository(Specialist).delete({ seniorId: id });
      await manager.getRepository(HealthProfile).delete({ seniorId: id });
      await manager.getRepository(User).delete({ id });

      return {
        profilePhotoKey: profile.profilePhotoKey,
        photoKeys: photos.map(({ storageKey }) => storageKey),
        voiceKeys: messages.map(({ storageKey }) => storageKey),
        prescriptionKeys: prescriptions.map(({ storageKey }) => storageKey),
      };
    });

    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId: id, action: "ACCOUNT_DELETED", category: "Comptes", description: `Suppression autonome du compte ${user.fullName}.`, targetType: "user", targetId: id, details: { role: user.role } });

    // The database rows are removed atomically; external storage cleanup is best-effort.
    await Promise.all([
      ...(files.profilePhotoKey
        ? [this.removeStoredFile(this.profileStorage, files.profilePhotoKey)]
        : []),
      ...files.photoKeys.map((key) =>
        this.removeStoredFile(this.photoStorage, key),
      ),
      ...files.voiceKeys.map((key) =>
        this.removeStoredFile(this.voiceStorage, key),
      ),
      ...files.prescriptionKeys.map((key) =>
        this.removeStoredFile(this.prescriptionStorage, key),
      ),
    ]);
    return { deleted: true };
  }

  /** Suppression autonome du compte connecté, avec un périmètre adapté à chaque rôle. */
  async deleteOwnAccount(id: string, currentPassword: string) {
    const user = await this.findById(id);
    // Inatteignable via les guards HTTP (SENIOR/FAMILY uniquement), mais ce service
    // est public : refuser explicitement plutôt que traiter un admin comme senior.
    if (user?.role === Role.ADMIN) throw new ForbiddenException("La suppression d'un compte administrateur passe par la console.");
    if (user?.role === Role.FAMILY) return this.deleteFamilyAccount(id, currentPassword);
    return this.deleteSeniorAccount(id, currentPassword);
  }

  /** Suppression d'un compte famille : ses rattachements, ses envois et ses jetons, sans toucher aux données des seniors suivis. */
  async deleteFamilyAccount(id: string, currentPassword: string) {
    const user = await this.findByIdWithPassword(id);
    // Même réponse 401 si le compte a déjà disparu : pas d'oracle d'existence.
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Mot de passe actuel incorrect.");
    }

    const files = await this.dataSource.transaction(async (manager) => {
      const photoRepo = manager.getRepository(FamilyPhoto);
      const prescriptionRepo = manager.getRepository(Prescription);
      const photos = await photoRepo.find({
        where: { uploadedByFamilyId: id },
        select: { storageKey: true },
      });
      const prescriptions = await prescriptionRepo.find({
        where: { uploadedByFamilyId: id },
        select: { storageKey: true },
      });
      const profile = await this.findByIdWithPhoto(id);

      await photoRepo.delete({ uploadedByFamilyId: id });
      await prescriptionRepo.delete({ uploadedByFamilyId: id });
      await manager.getRepository(SupportTicket).delete({ creatorId: id });
      await manager.getRepository(PushToken).delete({ userId: id });
      // Une demande adressée au compte supprimé ne pourra plus être traitée.
      await manager.getRepository(HelpRequest).delete({ familyId: id });
      // Garder les alertes et leur historique; supprimer seulement l'attribution au compte effacé.
      await manager.getRepository(Alert).update({ resolvedById: id }, { resolvedById: null });
      await manager.getRepository(Alert).update({ handledById: id }, { handledById: null });
      await manager.getRepository(SeniorLink).delete({ familyId: id });
      await manager.getRepository(User).delete({ id });

      return {
        profilePhotoKey: profile.profilePhotoKey,
        photoKeys: photos.map(({ storageKey }) => storageKey),
        prescriptionKeys: prescriptions.map(({ storageKey }) => storageKey),
      };
    });

    this.realtime.disconnectUser(id);
    await this.audit.record({ actorId: id, action: "ACCOUNT_DELETED", category: "Comptes", description: `Suppression autonome du compte ${user.fullName}.`, targetType: "user", targetId: id, details: { role: user.role } });

    // The database rows are removed atomically; external storage cleanup is best-effort.
    await Promise.all([
      ...(files.profilePhotoKey
        ? [this.removeStoredFile(this.profileStorage, files.profilePhotoKey)]
        : []),
      ...files.photoKeys.map((key) =>
        this.removeStoredFile(this.photoStorage, key),
      ),
      ...files.prescriptionKeys.map((key) =>
        this.removeStoredFile(this.prescriptionStorage, key),
      ),
    ]);
    return { deleted: true };
  }

  /** Charge plusieurs comptes en une requête pour éviter les lectures N+1. */
  findByIds(ids: string[]) {
    if (ids.length === 0) return Promise.resolve([] as User[]);
    return this.repo.find({ where: { id: In(ids) } });
  }

  findByInviteCode(inviteCode: string) {
    return this.repo.findOne({
      where: {
        inviteCode: inviteCode.toUpperCase(),
        role: Role.SENIOR,
        // Un compte désactivé par la console ne doit plus accepter de rattachements.
        isActive: true,
        inviteCodeExpiresAt: MoreThan(new Date()),
      },
    });
  }

  async renewInviteCode(id: string) {
    const user = await this.requireUser(id);
    if (user.role !== Role.SENIOR) throw new NotFoundException("Compte senior introuvable.");
    user.inviteCode = await this.generateUniqueInviteCode();
    user.inviteCodeExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.repo.save(user);
    return { inviteCode: user.inviteCode, inviteCodeExpiresAt: user.inviteCodeExpiresAt };
  }

  /** Returns the current invite code, renewing it only when it has expired. */
  async getOrCreateInviteCode(id: string) {
    const user = await this.requireUser(id);
    if (user.role !== Role.SENIOR) throw new NotFoundException("Compte senior introuvable.");
    if (!user.inviteCode || !user.inviteCodeExpiresAt || user.inviteCodeExpiresAt <= new Date()) {
      user.inviteCode = await this.generateUniqueInviteCode();
      user.inviteCodeExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await this.repo.save(user);
    }
    return { inviteCode: user.inviteCode, inviteCodeExpiresAt: user.inviteCodeExpiresAt };
  }

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email: email.toLowerCase() } });
  }

  /** Variante qui charge aussi le hash du mot de passe (pour le login uniquement). */
  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder("u")
      .addSelect("u.passwordHash")
      .where("u.email = :email", { email: email.toLowerCase() })
      .getOne();
  }

  private findByIdWithPassword(id: string) {
    return this.repo
      .createQueryBuilder("u")
      .addSelect("u.passwordHash")
      .where("u.id = :id", { id })
      .getOne();
  }

  private findByIdWithPhoto(id: string) {
    return this.repo
      .createQueryBuilder("u")
      .addSelect(["u.profilePhotoKey", "u.profilePhotoMimeType"])
      .where("u.id = :id", { id })
      .getOne()
      .then((user) => {
        if (!user) throw new NotFoundException("Compte introuvable.");
        return user;
      });
  }

  private async requireUser(id: string) {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException("Compte introuvable.");
    return user;
  }

  private async requireManagedAccount(id: string) {
    const user = await this.requireUser(id);
    if (user.role === Role.ADMIN) throw new NotFoundException("Compte utilisateur introuvable.");
    return user;
  }

  private async toAdminProfile(user: User) {
    return {
      id: user.id, fullName: user.fullName, email: user.email, phone: user.phone,
      role: user.role, isActive: user.isActive, createdAt: user.createdAt,
      profilePhotoUpdatedAt: user.profilePhotoUpdatedAt, termsAcceptedAt: user.termsAcceptedAt,
      termsVersion: user.termsVersion, privacyPolicyAcceptedAt: user.privacyPolicyAcceptedAt,
      privacyPolicyVersion: user.privacyPolicyVersion, inviteCodeExpiresAt: user.inviteCodeExpiresAt,
      isBetaTester: isBetaAccessActive(user.isBetaTester, user.betaAccessExpiresAt),
      betaAccessExpiresAt: user.betaAccessExpiresAt,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionPlan: user.subscriptionPlan,
      effectivePlan: await this.billing.effectivePlanOf(user),
      premiumAccess: await this.billing.effectivePremiumAccess(user),
    };
  }

  private async toPublicProfile(user: User) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      inviteCode: user.inviteCode,
      inviteCodeExpiresAt: user.inviteCodeExpiresAt,
      phone: user.phone,
      profilePhotoUpdatedAt: user.profilePhotoUpdatedAt,
      isBetaTester: isBetaAccessActive(user.isBetaTester, user.betaAccessExpiresAt),
      betaAccessExpiresAt: user.betaAccessExpiresAt,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionPlan: user.subscriptionPlan,
      effectivePlan: await this.billing.effectivePlanOf(user),
      premiumAccess: await this.billing.effectivePremiumAccess(user),
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    );
  }

  private async removeStoredFile(
    storage: ProfileStorageService | PhotoStorageService | VoiceStorageService,
    key: string,
  ) {
    try {
      await storage.remove(key);
    } catch (error) {
      this.logger.error(
        `Impossible de supprimer le média ${key}.`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async create(data: {
    fullName: string;
    email: string;
    phone?: string | null;
    passwordHash: string;
    role: Role;
    termsAcceptedAt: Date;
    termsVersion: string;
    privacyPolicyAcceptedAt: Date;
    privacyPolicyVersion: string;
  }) {
    const user = this.repo.create({
      ...data,
      email: data.email.toLowerCase(),
      inviteCode:
        data.role === Role.SENIOR
          ? await this.generateUniqueInviteCode()
          : null,
      inviteCodeExpiresAt:
        data.role === Role.SENIOR
          ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          : null,
    });
    return this.repo.save(user);
  }

  /** Code de 6 caractères, sans caractères ambigus (0/O, 1/I) pour faciliter la dictée. */
  private async generateUniqueInviteCode(): Promise<string> {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (;;) {
      const code = Array.from(
        { length: 6 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
      const exists = await this.repo.exist({ where: { inviteCode: code } });
      if (!exists) return code;
    }
  }

  async setPasswordResetToken(
    email: string,
    tokenHash: string,
    expiresAt: Date,
  ) {
    const user = await this.findByEmail(email);
    if (!user) return false;
    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = expiresAt;
    await this.repo.save(user);
    return true;
  }

  async resetPasswordByToken(tokenHash: string, newPassword: string) {
    const user = await this.repo
      .createQueryBuilder("u")
      .addSelect([
        "u.passwordHash",
        "u.resetPasswordTokenHash",
        "u.resetPasswordExpiresAt",
      ])
      .where("u.resetPasswordTokenHash = :tokenHash", { tokenHash })
      .andWhere("u.resetPasswordExpiresAt > NOW()")
      .getOne();

    if (!user) return false;

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.sessionVersion += 1;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await this.repo.save(user);
    this.realtime.disconnectUser(user.id);
    return true;
  }
}
