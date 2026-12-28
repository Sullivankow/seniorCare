import { ConsoleLogger, LoggerService } from "@nestjs/common";
import { sanitizeLogMessage } from "../common/sanitize-log";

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
    const message = sanitizeLogMessage(value);
    this.entries.push({ timestamp: new Date().toISOString(), level, message });
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity);
  }
}
