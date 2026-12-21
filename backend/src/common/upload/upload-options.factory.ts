import { BadRequestException } from "@nestjs/common";
import { diskStorage } from "multer";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";

export interface UploadOptionsInput {
  /** Plafond par fichier, en octets (politique propre à chaque endpoint). */
  maxBytes: number;
  /** Types MIME annoncés acceptés — premier filtre, avant le contrôle de signature. */
  allowedMimeTypes: readonly string[];
  /** Message renvoyé quand le type annoncé est refusé. */
  rejectedMessage: string;
}

/**
 * Normalise un type MIME annoncé : `audio/webm;codecs=opus` -> `audio/webm`.
 * Certains clients ajoutent des paramètres MIME qu'il faut ignorer avant
 * comparaison avec la liste des types acceptés.
 */
export function normalizeMimeType(mimetype: string): string {
  return mimetype.split(";")[0].trim().toLowerCase();
}

/**
 * Fabrique les options Multer partagées par tous les endpoints d'upload :
 * - fichiers temporaires hors du répertoire public, sous noms imprévisibles ;
 * - plafond de taille par fichier ;
 * - premier filtre sur le type MIME annoncé (le contenu réel est vérifié
 *   ensuite par `assertUploadedFileSignature`, le MIME étant falsifiable).
 */
export function createUploadOptions({
  maxBytes,
  allowedMimeTypes,
  rejectedMessage,
}: UploadOptionsInput) {
  const accepted = new Set(allowedMimeTypes);
  return {
    storage: diskStorage({
      destination: tmpdir(),
      filename: (
        _request: unknown,
        _file: unknown,
        callback: (error: Error | null, filename: string) => void,
      ) => {
        callback(null, `${randomUUID()}.upload`);
      },
    }),
    limits: { fileSize: maxBytes },
    fileFilter: (
      _request: unknown,
      file: { mimetype: string },
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      if (!accepted.has(normalizeMimeType(file.mimetype))) {
        callback(new BadRequestException(rejectedMessage), false);
        return;
      }
      callback(null, true);
    },
  };
}
