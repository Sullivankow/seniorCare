/** Shared display helpers: every screen reuses them instead of local variants. */

/** Polling cadence of the live screens (dashboard counters, support tickets). */
export const POLL_INTERVAL_MS = 30_000;
export const POLL_INTERVAL_SECONDS = POLL_INTERVAL_MS / 1000;

/** Tolerant date rendering: invalid or missing values show a fallback, never crash. */
export function formatDateTime(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return fallback;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(time);
}

/** French byte rendering for storage usage, never crashing on bad input. */
export function formatBytes(value: number | null | undefined, fallback = "—"): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return fallback;
  const units: Array<[string, number]> = [["Go", 1024 ** 3], ["Mo", 1024 ** 2], ["ko", 1024]];
  for (const [unit, size] of units) {
    if (value >= size) {
      const amount = value / size;
      const rounded = Number.isInteger(amount) ? String(amount) : amount.toFixed(1).replace(".", ",");
      return `${rounded} ${unit}`;
    }
  }
  return `${value} o`;
}

/** Tickets still awaiting a team action (anything but resolved). */
export function openTickets<T extends { status: string }>(tickets: readonly T[]): T[] {
  return tickets.filter((ticket) => ticket.status !== "Résolu");
}

/** Single wording for push/storage/email probes across dashboard and operations. */
export function pushStatusLabel(status: string): string {
  if (status === "ok") return "En ligne";
  if (status === "unknown") return "Pas encore testé";
  return "Hors ligne";
}
