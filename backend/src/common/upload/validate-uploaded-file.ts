import { BadRequestException } from "@nestjs/common";
import { open } from "node:fs/promises";
import { FileKind, MIME_TYPES_OF_KIND } from "./file-kind";
import { FILE_SIGNATURE_HEAD_BYTES, detectFileKind } from "./file-signatures";
import { normalizeMimeType } from "./upload-options.factory";

type UploadedTempFile = Pick<
  Express.Multer.File,
  "path" | "mimetype" | "size" | "buffer"
>;

/**
 * Vérifie qu'un fichier reçu par Multer est réellement du format annoncé,
 * avant tout stockage (local/S3) et toute écriture en base.
 *
 * Trois rejets possibles, avec le même message (ne pas révéler au client
 * lequel des contrôles a échoué) :
 * - contenu vide ;
 * - signature inconnue ou hors des familles autorisées par l'endpoint ;
 * - contenu valide mais d'une autre famille que le type MIME annoncé.
 *
 * Performance : seule la tête du fichier (16 octets) est lue, en une seule
 * lecture positionnée — coût constant quelle que soit la taille du fichier.
 */
export async function assertUploadedFileSignature(
  file: UploadedTempFile,
  allowedKinds: readonly FileKind[],
  rejectedMessage: string,
): Promise<FileKind> {
  if (file.size === 0) throw new BadRequestException(rejectedMessage);

  const kind = detectFileKind(await readFileHead(file));
  const claimed = normalizeMimeType(file.mimetype);
  if (
    !kind ||
    !allowedKinds.includes(kind) ||
    !MIME_TYPES_OF_KIND[kind].includes(claimed)
  ) {
    throw new BadRequestException(rejectedMessage);
  }
  return kind;
}

/**
 * Lit les premiers octets du fichier temporaire, sans le charger en entier.
 * Le repli sur `buffer` couvre un éventuel stockage Multer en mémoire.
 * Un fichier temporaire illisible est un problème d'infrastructure, pas une
 * erreur client : l'exception remonte volontairement en erreur 500.
 */
async function readFileHead(file: UploadedTempFile): Promise<Buffer> {
  if (file.buffer?.length) {
    return file.buffer.subarray(0, FILE_SIGNATURE_HEAD_BYTES);
  }
  const handle = await open(file.path, "r");
  try {
    const head = Buffer.alloc(FILE_SIGNATURE_HEAD_BYTES);
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    return head.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}
