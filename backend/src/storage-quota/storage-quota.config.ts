import type { ConfigService } from "@nestjs/config";

/** Quota par défaut d'un espace senior : photos, vocaux et ordonnances cumulés. */
export const DEFAULT_SENIOR_STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024;

const UNIT_MULTIPLIER: Record<string, number> = {
  b: 1,
  kb: 1024,
  mb: 1024 * 1024,
  gb: 1024 * 1024 * 1024,
};

/**
 * Convertit un quota de configuration ("512MB", "1GB", "1073741824") en octets.
 * Les suffixes évitent de compter les zéros ; un nombre seul vaut des octets.
 */
export function parseBytes(value: string): number {
  const match = /^\s*(\d+)\s*(b|kb|mb|gb)?\s*$/i.exec(value ?? "");
  if (!match) {
    throw new Error(
      `Quota invalide : "${value}". Format attendu : nombre d'octets ou nombre + unité (KB, MB, GB), par exemple "1GB".`,
    );
  }
  return Number(match[1]) * UNIT_MULTIPLIER[(match[2] ?? "b").toLowerCase()];
}

/**
 * Résout le quota des espaces seniors. Échoue tôt (démarrage) plutôt qu'au
 * premier upload : un quota invalide ne doit jamais bloquer ou laisser passer
 * silencieusement.
 */
export function resolveStorageQuotaBytes(
  config: Pick<ConfigService, "get">,
): number {
  const raw = config.get<string>("SENIOR_STORAGE_QUOTA_BYTES");
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return DEFAULT_SENIOR_STORAGE_QUOTA_BYTES;
  }
  return parseBytes(String(raw));
}

/** Rendu français pour les messages de quota ("850 Mo", "1 Go"). */
export function formatBytesFr(bytes: number): string {
  const units: Array<[string, number]> = [
    ["Go", 1024 * 1024 * 1024],
    ["Mo", 1024 * 1024],
    ["ko", 1024],
  ];
  for (const [unit, size] of units) {
    if (bytes >= size) {
      const value = bytes / size;
      const rounded = Number.isInteger(value) ? String(value) : value.toFixed(1).replace(".", ",");
      return `${rounded} ${unit}`;
    }
  }
  return `${bytes} o`;
}
