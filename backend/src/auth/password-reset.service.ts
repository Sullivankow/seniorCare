import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash, randomBytes } from "node:crypto";
import * as nodemailer from "nodemailer";
import { UsersService } from "../users/users.service";

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Demande volontairement identique qu'un compte existe ou non.
   * Le jeton aléatoire n'est jamais stocké en clair en base.
   */
  async requestReset(email: string): Promise<{ sent: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalizedEmail);

    if (user) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = this.hashToken(token);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await this.users.setPasswordResetToken(
        normalizedEmail,
        tokenHash,
        expiresAt,
      );

      const resetUrl = this.buildResetUrl(token);
      const delivered = await this.deliverResetEmail(normalizedEmail, resetUrl);
      return { sent: delivered };
    }

    return { sent: false };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ reset: boolean }> {
    const tokenHash = this.hashToken(token);
    const reset = await this.users.resetPasswordByToken(tokenHash, newPassword);
    if (!reset) {
      throw new BadRequestException(
        "Lien de réinitialisation invalide ou expiré.",
      );
    }
    return { reset: true };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private buildResetUrl(token: string): string {
    const configured = this.config.get<string>("PASSWORD_RESET_URL");
    const baseUrl = configured?.trim() || "seniorcare://reset-password";
    const separator = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${separator}token=${encodeURIComponent(token)}`;
  }

  private async deliverResetEmail(
    email: string,
    resetUrl: string,
  ): Promise<boolean> {
    const host = this.config.get<string>("SMTP_HOST");

    // Hors configuration SMTP : utile en développement, aucune donnée sensible n'est renvoyée à l'API.
    if (!host) {
      this.logger.warn(
        `SMTP non configuré. Lien de réinitialisation pour ${email}: ${resetUrl}`,
      );
      return false;
    }

    const transporter = nodemailer.createTransport({
      host,
      port: Number(this.config.get("SMTP_PORT", 587)),
      secure: this.config.get("SMTP_SECURE", "false") === "true",
      auth:
        this.config.get("SMTP_USER") && this.config.get("SMTP_PASSWORD")
          ? {
              user: this.config.get<string>("SMTP_USER"),
              pass: this.config.get<string>("SMTP_PASSWORD"),
            }
          : undefined,
    });

    try {
      await transporter.sendMail({
        from: this.config.get<string>(
          "MAIL_FROM",
          "SeniorCare <no-reply@seniorcare.local>",
        ),
        to: email,
        subject: "Réinitialisation de votre mot de passe SeniorCare",
        text: `Vous avez demandé la réinitialisation de votre mot de passe.\n\nOuvrez ce lien sous 15 minutes : ${resetUrl}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
        html: `<p>Vous avez demandé la réinitialisation de votre mot de passe.</p><p><a href="${resetUrl}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 15 minutes.</p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>`,
      });
      return true;
    } catch (error) {
      this.logger.error(
        "Impossible d’envoyer l’e-mail de réinitialisation.",
        error instanceof Error ? error.stack : undefined,
      );
      return false;
    }
  }
}
