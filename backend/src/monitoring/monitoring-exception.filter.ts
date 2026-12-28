import { ArgumentsHost, Catch, HttpException } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { SentryGlobalFilter } from "@sentry/nestjs/setup";
import { MonitoringService } from "./monitoring.service";

/**
 * Filtre d'exceptions global unique : toute erreur HTTP 5xx (ou non-HTTP)
 * est enregistrée dans le journal de supervision consultable depuis la
 * console admin, puis transmise à Sentry et au rendu Nest standard via
 * SentryGlobalFilter. Les 4xx (erreurs client attendues) sont ignorées.
 */
@Catch()
export class MonitoringExceptionFilter extends SentryGlobalFilter {
  constructor(
    private readonly monitoring: MonitoringService,
    httpAdapterHost: HttpAdapterHost,
  ) {
    super(httpAdapterHost.httpAdapter);
  }

  override async catch(exception: unknown, host: ArgumentsHost): Promise<void> {
    try {
      if (host.getType() === "http") {
        const status = exception instanceof HttpException ? exception.getStatus() : 500;
        if (status >= 500) {
          const request = host.switchToHttp().getRequest<{ method?: string; url?: string }>();
          const url = typeof request?.url === "string" ? request.url.split("?")[0].slice(0, 200) : null;
          await this.monitoring.capture({
            source: "backend",
            level: "error",
            kind: `http.${status}`,
            message: exception instanceof Error ? exception.message : "Erreur interne.",
            context: {
              ...(typeof request?.method === "string" ? { method: request.method } : {}),
              ...(url ? { route: url } : {}),
            },
          });
        }
      }
    } catch {
      // Best-effort : ne jamais casser le rendu de l'erreur d'origine.
    }
    return super.catch(exception, host);
  }
}
