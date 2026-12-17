import { ConsoleLogger, LoggerService } from "@nestjs/common";

export interface DiagnosticLog {
  timestamp: string;
  level: "warn" | "error";
  message: string;
}

/** Keeps a small in-memory window of sanitized warnings/errors for the admin health page. */
export class DiagnosticLogger extends ConsoleLogger implements LoggerService {
  private static readonly capacity = 100;
  private static readonly entries: DiagnosticLog[] = [];

  warn(message: unknown, ...optionalParams: unknown[]) {
    super.warn(message as string, ...optionalParams);
    DiagnosticLogger.capture("warn", message);
  }

  error(message: unknown, ...optionalParams: unknown[]) {
    super.error(message as string, ...optionalParams);
    DiagnosticLogger.capture("error", message);
  }

  static recent() {
    return [...this.entries].reverse();
  }

  private static capture(level: DiagnosticLog["level"], value: unknown) {
    const raw = value instanceof Error ? value.message : typeof value === "string" ? value : String(value);
    const message = raw
      .replace(/Bearer\s+\S+/gi, "Bearer [masqué]")
      .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[e-mail masqué]")
      .replace(/\b\+?\d[\d .()-]{7,}\d\b/g, "[numéro masqué]")
      .replace(/(password|token|secret)\s*[:=]\s*[^\s,;]+/gi, "$1=[masqué]")
      .slice(0, 500);
    this.entries.push({ timestamp: new Date().toISOString(), level, message });
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity);
  }
}
