import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { PushToken } from "./push-token.entity";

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

  constructor(
    @InjectRepository(PushToken)
    private readonly repo: Repository<PushToken>,
  ) {}

  async register(userId: string, token: string) {
    // Un jeton appartient à un seul compte, même si l'appareil change de session.
    await this.repo.upsert({ userId, token }, ["token"]);
    return { registered: true };
  }

  async unregister(userId: string, token: string) {
    await this.repo.delete({ userId, token });
    return { unregistered: true };
  }

  /** L'échec du service push ne doit jamais annuler l'envoi d'une photo. */
  async notifyPhotoReceived(userId: string, senderName: string) {
    try {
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

  /** Envoie le SOS à tous les jetons actifs des proches liés au senior. */
  async notifyUrgency(familyIds: string[], seniorId: string, alertId: string, seniorName: string) {
    if (familyIds.length === 0) return;
    try {
      const registrations = await this.repo.find({ where: { userId: In(familyIds) } });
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
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(registrations.map(({ token }) => makeMessage(token))),
    });
    if (!response.ok) {
      this.logger.warn(
        `Expo Push a répondu avec le statut ${response.status} pour ${context}.`,
      );
      return;
    }

    const result = (await response.json()) as { data?: ExpoPushTicket[] };
    const invalidTokens: string[] = [];
    registrations.forEach(({ token }, index) => {
      const ticket = result.data?.[index];
      if (ticket?.status !== "error") return;
      const error = ticket.details?.error ?? "ErreurExpoInconnue";
      this.logger.warn(`Expo a refusé un envoi (${error}) pour ${context}.`);
      if (error === "DeviceNotRegistered") invalidTokens.push(token);
    });
    if (invalidTokens.length > 0) {
      await this.repo.delete({ token: In(invalidTokens) });
    }
  }
}
