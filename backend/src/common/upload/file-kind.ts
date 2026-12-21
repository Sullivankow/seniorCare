/**
 * Familles de contenu détectées depuis les premiers octets d'un fichier
 * (« magic bytes »). Le type MIME annoncé par le client est falsifiable :
 * seule la signature réelle du contenu fait foi avant le stockage.
 */
export type FileKind =
  | "jpeg"
  | "png"
  | "webp"
  | "pdf"
  | "mp4"
  | "webm"
  | "aac";

/**
 * Types MIME que le client peut légitimement annoncer pour chaque famille
 * détectée. Le rapprochement contenu/déclaration rejette un exécutable
 * renommé en `.png`, même avec un MIME autorisé.
 */
export const MIME_TYPES_OF_KIND: Record<FileKind, readonly string[]> = {
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  pdf: ["application/pdf"],
  // Conteneur ISO BMFF : les `.mp4` et les `.m4a` (enregistreur vocal Expo)
  // partagent la boîte `ftyp`, d'où plusieurs déclarations acceptées.
  mp4: ["audio/mp4", "audio/m4a", "audio/x-m4a"],
  // En-tête EBML, commun à WebM et Matroska (même famille de conteneurs).
  webm: ["audio/webm"],
  // AAC brut (trame ADTS), sans conteneur.
  aac: ["audio/aac"],
};

function mimeTypesOf(kinds: readonly FileKind[]): readonly string[] {
  return [...new Set(kinds.flatMap((kind) => MIME_TYPES_OF_KIND[kind]))];
}

/** Formats acceptés par les albums photo et les photos de profil. */
export const IMAGE_FILE_KINDS: readonly FileKind[] = ["jpeg", "png", "webp"];
export const IMAGE_MIME_TYPES: readonly string[] = mimeTypesOf(IMAGE_FILE_KINDS);

/** Formats acceptés par les messages vocaux. */
export const AUDIO_FILE_KINDS: readonly FileKind[] = ["mp4", "webm", "aac"];
export const AUDIO_MIME_TYPES: readonly string[] = mimeTypesOf(AUDIO_FILE_KINDS);

/** Formats acceptés par les ordonnances (PDF ou photo du document). */
export const DOCUMENT_FILE_KINDS: readonly FileKind[] = [
  "pdf",
  "jpeg",
  "png",
  "webp",
];
export const DOCUMENT_MIME_TYPES: readonly string[] =
  mimeTypesOf(DOCUMENT_FILE_KINDS);
