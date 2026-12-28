import { Injectable, OnModuleInit } from "@nestjs/common";
import { DataSource } from "typeorm";

export interface AdminSettings {
  notificationsEnabled: boolean;
  securityAlertsEnabled: boolean;
  maintenanceMode: boolean;
  appVersion: string;
  maintenanceMessage: string;
  /** Monétisation : éteint = lancement gratuit pour tous, allumé = formules appliquées. */
  paidModeEnabled: boolean;
}

const DEFAULT_SETTINGS: AdminSettings = {
  notificationsEnabled: true,
  securityAlertsEnabled: true,
  maintenanceMode: false,
  appVersion: "1.0.0",
  maintenanceMessage: "",
  paidModeEnabled: false,
};

@Injectable()
export class AdminSettingsService implements OnModuleInit {
  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    // En production, le schéma appartient aux scripts versionnés (create-admin-settings.sql) :
    // le compte applicatif ne doit ni avoir les droits DDL ni gérer le schéma au démarrage.
    if (process.env.NODE_ENV === "production") return;
    // Keep older installations usable; the SQL migration remains the preferred production setup.
    await this.dataSource.query(`CREATE TABLE IF NOT EXISTS admin_settings (
      key text PRIMARY KEY,
      value jsonb NOT NULL DEFAULT '{}'::jsonb,
      "updatedAt" timestamptz NOT NULL DEFAULT now()
    )`);
  }

  async get(): Promise<AdminSettings> {
    const rows = await this.dataSource.query(`SELECT value FROM admin_settings WHERE key = 'console' LIMIT 1`);
    return { ...DEFAULT_SETTINGS, ...(rows[0]?.value ?? {}) };
  }

  async save(settings: AdminSettings): Promise<AdminSettings> {
    const value = { ...DEFAULT_SETTINGS, ...settings };
    await this.dataSource.query(`INSERT INTO admin_settings (key, value, "updatedAt") VALUES ('console', $1::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now()`, [JSON.stringify(value)]);
    return value;
  }
}
