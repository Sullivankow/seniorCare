import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { PushToken } from "./push-token.entity";
import { User } from "../users/user.entity";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_BATCH_SIZE = 100;

interface ExpoPushTicket {
  status?: string;
  details?: { error?: string };
}

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId: "default";
  data: Record<string, string>;
}

@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);
  private readonly delivery = {
    attempts: 0, delivered: 0, failed: 0,
    lastAttemptAt: null as string | null, lastSuccessAt: null as string | null,
    lastFailureAt: null as string | null, lastError: null as string | null,
  };

  constructor(
    @InjectRepository(PushToken)
    private readonly repo: Repository<PushToken>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async familyPreferences(userId: string) {
    const user = await this.users.findOneBy({ id: userId });
    return {
      urgencyEnabled: user?.familyUrgencyNotificationsEnabled ?? true,
      helpRequestsEnabled: user?.familyHelpRequestNotificationsEnabled ?? true,
    };
  }

  async updateFamilyPreferences(userId: string, preferences: { urgencyEnabled?: boolean; helpRequestsEnabled?: boolean }) {
    if (preferences.urgencyEnabled === undefined && preferences.helpRequestsEnabled === undefined) {
      throw new BadRequestException("Indiquez au moins une préférence de notification.");
    }
    const update: Partial<User> = {};
    if (preferences.urgencyEnabled !== undefined) update.familyUrgencyNotificationsEnabled = preferences.urgencyEnabled;
    if (preferences.helpRequestsEnabled !== undefined) update.familyHelpRequestNotificationsEnabled = preferences.helpRequestsEnabled;
    await this.users.update({ id: userId }, update);
    return this.familyPreferences(userId);
  }

  async register(userId: string, token: string) {
    // Un jeton appartient à un seul compte, même si l'appareil change de session.
    await this.repo.upsert({ userId, token }, ["token"]);
    return { registered: true };
  }

  async unregister(userId: string, token: string) {
    await this.repo.delete({ userId, token });
    return { unregistered: true };
  }

  async healthSnapshot() {
    const [registeredDevices, latestToken] = await Promise.all([
      this.repo.count(),
      this.repo.findOne({ order: { createdAt: "DESC" } }),
    ]);
    const status = registeredDevices === 0 ? "no_devices"
      : this.delivery.lastFailureAt && (!this.delivery.lastSuccessAt || this.delivery.lastFailureAt > this.delivery.lastSuccessAt)
        ? "degraded"
        : this.delivery.attempts > 0 ? "operational" : "not_tested";
    return {
      status, registeredDevices, lastRegisteredAt: latestToken?.createdAt?.toISOString() ?? null,
      ...this.delivery,
    };
  }

  /** L'échec du service push ne doit jamais annuler l'envoi d'une photo. */
  async notifyPhotoReceived(userId: string, senderName: string) {
    try {
      const user = await this.users.findOneBy({ id: userId });
      if (user?.isActive === false) return;
      const registrations = await this.repo.find({ where: { userId } });
      await this.sendToRegistrations(
        registrations,
        (token) => ({
          to: token,
          title: "Une nouvelle photo",
          body: `${senderName} vous a envoyé une photo.`,
          sound: "default",
          channelId: "default",
          data: { type: "family-photo", userId, route: "/photos" },
        }),
        `notification photo au compte ${userId}`,
      );
    } catch (error) {
      this.logger.warn(
        `Impossible d'envoyer la notification photo au compte ${userId}.`,
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  async notifyHelpRequest(userId: string, seniorId: string, requestId: string, seniorName: string, title: string) {
    try {
      const user = await this.users.findOneBy({ id: userId });
      if (user?.familyHelpRequestNotificationsEnabled === false || user?.isActive === false) return;
      const registrations = await this.repo.find({ where: { userId } });
      await this.sendToRegistrations(registrations, (token) => ({
        to: token, title: "Nouvelle demande d'aide", body: `${seniorName} : ${title.toLowerCase()}.`,
        sound: "default", channelId: "default", data: { type: "help-request", seniorId, requestId, route: "/requests" },
      }), `demande d'aide ${requestId}`);
    } catch (error) {
      this.logger.warn(`Impossible d'envoyer la notification de demande ${requestId}.`, error instanceof Error ? error.message : undefined);
    }
  }

  /** Informe le senior qu'un proche a pris une tâche de l'agenda en charge. */
  async notifyTaskTaken(userId: string, taskTitle: string, companionName: string) {
    try {
      const user = await this.users.findOneBy({ id: userId });
      if (user?.isActive === false) return;
      const registrations = await this.repo.find({ where: { userId } });
      await this.sendToRegistrations(registrations, (token) => ({
        to: token,
        title: "Un proche s'en occupe",
        body: `${companionName} s'occupe de « ${taskTitle} ».`,
        sound: "default",
        channelId: "default",
        data: { type: "task-assigned", route: "/calendar" },
      }), `prise en charge de la tâche ${taskTitle}`);
    } catch (error) {
      this.logger.warn("Impossible d'envoyer la notification de prise en charge d'une tâche.", error instanceof Error ? error.message : undefined);
    }
  }

  /** Envoie le SOS à tous les jetons actifs des proches liés au senior. */
  async notifyUrgency(familyIds: string[], seniorId: string, alertId: string, seniorName: string) {
    if (familyIds.length === 0) return;
    try {
      const enabledUsers = await this.users.find({
        select: { id: true },
        where: { id: In(familyIds), familyUrgencyNotificationsEnabled: true, isActive: true },
      });
      if (enabledUsers.length === 0) return;
      const registrations = await this.repo.find({ where: { userId: In(enabledUsers.map(({ id }) => id)) } });
      await this.sendToRegistrations(
        registrations,
        (token) => ({
          to: token,
          title: "Alerte d’urgence",
          body: `${seniorName} a déclenché une alerte SOS.`,
          sound: "default",
          channelId: "default",
          data: { type: "family-alert", seniorId, alertId },
        }),
        `notification d'urgence pour l'alerte ${alertId}`,
      );
    } catch (error) {
      this.logger.warn(
        `Impossible d'envoyer la notification d'urgence pour l'alerte ${alertId}.`,
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  private async sendToRegistrations(
    registrations: PushToken[],
    makeMessage: (token: string) => ExpoPushMessage,
    context: string,
  ) {
    for (let offset = 0; offset < registrations.length; offset += EXPO_BATCH_SIZE) {
      try {
        await this.sendBatch(registrations.slice(offset, offset + EXPO_BATCH_SIZE), makeMessage, context);
      } catch (error) {
        this.recordFailure(registrations.slice(offset, offset + EXPO_BATCH_SIZE).length,
          error instanceof Error ? error.message : "Erreur réseau inconnue");
        this.logger.warn(
          `Échec de l'envoi Expo pour ${context}.`,
          error instanceof Error ? error.message : undefined,
        );
      }
    }
  }

  private async sendBatch(
    registrations: PushToken[],
    makeMessage: (token: string) => ExpoPushMessage,
    context: string,
  ) {
    this.delivery.attempts += registrations.length;
    this.delivery.lastAttemptAt = new Date().toISOString();
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(registrations.map(({ token }) => makeMessage(token))),
    });
    if (!response.ok) {
      this.recordFailure(registrations.length, `HTTP ${response.status}`);
      this.logger.warn(
        `Expo Push a répondu avec le statut ${response.status} pour ${context}.`,
      );
      return;
    }

    const result = (await response.json()) as { data?: ExpoPushTicket[] };
    const invalidTokens: string[] = [];
    let delivered = 0;
    let failed = 0;
    registrations.forEach(({ token }, index) => {
      const ticket = result.data?.[index];
      if (ticket?.status === "ok") { delivered += 1; return; }
      if (ticket?.status !== "error") { failed += 1; return; }
      failed += 1;
      const error = ticket.details?.error ?? "ErreurExpoInconnue";
      this.delivery.lastError = error;
      this.logger.warn(`Expo a refusé un envoi (${error}) pour ${context}.`);
      if (error === "DeviceNotRegistered") invalidTokens.push(token);
    });
    this.delivery.delivered += delivered;
    this.delivery.failed += failed;
    if (delivered > 0) this.delivery.lastSuccessAt = new Date().toISOString();
    if (failed > 0) this.delivery.lastFailureAt = new Date().toISOString();
    if (invalidTokens.length > 0) {
      await this.repo.delete({ token: In(invalidTokens) });
    }
  }

  private recordFailure(count: number, reason: string) {
    this.delivery.failed += count;
    this.delivery.lastFailureAt = new Date().toISOString();
    this.delivery.lastError = reason.slice(0, 120);
  }
}
