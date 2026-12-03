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
      const batches = Array.from(
        { length: Math.ceil(registrations.length / EXPO_BATCH_SIZE) },
        (_, index) =>
          registrations.slice(
            index * EXPO_BATCH_SIZE,
            (index + 1) * EXPO_BATCH_SIZE,
          ),
      );
      await Promise.all(
        batches.map((batch) => this.sendBatch(userId, batch, senderName)),
      );
    } catch (error) {
      this.logger.warn(
        `Impossible d'envoyer la notification photo au compte ${userId}.`,
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  private async sendBatch(
    userId: string,
    registrations: PushToken[],
    senderName: string,
  ) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        registrations.map(({ token }) => ({
          to: token,
          title: "Une nouvelle photo",
          body: `${senderName} vous a envoyé une photo.`,
          sound: "default",
          badge: 1,
          channelId: "default",
          data: { type: "family-photo", userId, route: "/photos" },
        })),
      ),
    });
    if (!response.ok) {
      this.logger.warn(
        `Expo Push a répondu avec le statut ${response.status}.`,
      );
      return;
    }

    const result = (await response.json()) as { data?: ExpoPushTicket[] };
    const invalidTokens = registrations
      .filter(
        (_, index) =>
          result.data?.[index]?.details?.error === "DeviceNotRegistered",
      )
      .map(({ token }) => token);
    if (invalidTokens.length > 0) {
      await this.repo.delete({ userId, token: In(invalidTokens) });
    }
  }
}
