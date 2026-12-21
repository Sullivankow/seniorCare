import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { rm } from "node:fs/promises";
import { finalize } from "rxjs";

/**
 * Supprime le fichier temporaire Multer une fois la réponse envoyée.
 * `finalize` s'exécute aussi quand le service échoue : aucun fichier
 * temporaire ne survit à une requête, succès comme échec, ce qui évite
 * l'accumulation de fichiers orphelins dans le répertoire temporaire.
 */
@Injectable()
export class CleanupUploadInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context
      .switchToHttp()
      .getRequest<{ file?: Express.Multer.File }>();
    return next.handle().pipe(
      finalize(() => {
        if (request.file?.path) {
          void rm(request.file.path, { force: true }).catch(() => undefined);
        }
      }),
    );
  }
}
