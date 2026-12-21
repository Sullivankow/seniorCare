import { FileKind } from "./file-kind";

/**
 * Nombre d'octets lus en tête de fichier. Couvre la plus longue signature
 * supportée (`RIFF....WEBP`, 12 octets) avec de la marge, sans jamais
 * charger le fichier entier en mémoire.
 */
export const FILE_SIGNATURE_HEAD_BYTES = 16;

function asciiAt(head: Buffer, offset: number, text: string): boolean {
  if (head.length < offset + text.length) return false;
  for (let index = 0; index < text.length; index += 1) {
    if (head[offset + index] !== text.charCodeAt(index)) return false;
  }
  return true;
}

/**
 * Identifie la famille d'un fichier depuis ses premiers octets.
 * Fonction pure et synchrone : volontairement sans dépendance ni I/O pour
 * rester triviale à tester et à réutiliser.
 *
 * Retourne `null` quand la signature est inconnue ou tronquée : un contenu
 * non reconnu ne doit jamais être stocké comme un format supporté.
 */
export function detectFileKind(head: Buffer): FileKind | null {
  if (head.length < 3) return null;

  // JPEG : SOI (FF D8) suivi du début du premier marqueur (FF).
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";

  // PNG : signature fixe de 8 octets.
  if (
    head.length >= 8 &&
    head[0] === 0x89 &&
    asciiAt(head, 1, "PNG") &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a
  ) {
    return "png";
  }

  // WebP : conteneur RIFF dont le type annoncé à l'offset 8 est "WEBP".
  if (asciiAt(head, 0, "RIFF") && asciiAt(head, 8, "WEBP")) return "webp";

  // PDF : en-tête "%PDF-" suivi du chiffre majeur de version ("1.x", "2.x").
  // Exiger la version écarte les fichiers texte commençant par "%PDF-" sans
  // être des documents valides.
  if (
    asciiAt(head, 0, "%PDF-") &&
    head.length > 5 &&
    head[5] >= 0x30 &&
    head[5] <= 0x39
  ) {
    return "pdf";
  }

  // MP4/M4A : boîte "ftyp" à l'offset 4 (après la taille sur 4 octets).
  // Les `.mov` partagent ce conteneur et sont acceptés comme même famille :
  // la vérification porte sur le format réel, pas sur l'extension.
  if (asciiAt(head, 4, "ftyp")) return "mp4";

  // WebM : en-tête EBML (1A 45 DF A3), aussi utilisé par Matroska.
  if (
    head.length >= 4 &&
    head[0] === 0x1a &&
    head[1] === 0x45 &&
    head[2] === 0xdf &&
    head[3] === 0xa3
  ) {
    return "webm";
  }

  // AAC brut (ADTS) : mot de synchro 0xFFF (12 bits à 1) + couche 00.
  // Le masque 0xF6 accepte 0xF1/0xF9 (MPEG-2/4) et rejette les couches MP3.
  if (head[0] === 0xff && head.length > 1 && (head[1] & 0xf6) === 0xf0) {
    return "aac";
  }

  return null;
}
