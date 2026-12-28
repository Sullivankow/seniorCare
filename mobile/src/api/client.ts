import { API_URL } from "../config";
import { File as ExpoFile } from "expo-file-system";
import { Platform } from "react-native";

/** Token JWT courant, alimenté par AuthContext. */
let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let premiumAccessRequiredHandler: (() => void) | null = null;
export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};
export const setPremiumAccessRequiredHandler = (handler: (() => void) | null) => {
  premiumAccessRequiredHandler = handler;
};

/** Délais par type d'appel : l'interface ne doit jamais attendre indéfiniment. */
const REQUEST_TIMEOUT_MS = 15_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
const UPLOAD_TIMEOUT_MS = 120_000;
/** Un seul nouvel essai, uniquement pour les lectures idempotentes en échec réseau. */
const GET_MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Télécharge un média privé en conservant le même contrôle JWT que les appels JSON. */
export async function downloadPrivateFile(path: string): Promise<ArrayBuffer> {
  let response: Response;
  try {
    response = await fetchWithTimeout(`${API_URL}${path}`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    }, DOWNLOAD_TIMEOUT_MS);
  } catch (error: unknown) {
    throw connectionError(error);
  }
  if (!response.ok) await parseResponse<never>(response);
  return response.arrayBuffer();
}

/** Erreur API avec le message renvoyé par le serveur (déjà lisible en français). */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    /** Délai serveur avant nouvel essai, en secondes (Retry-After). */
    public retryAfterSeconds?: number,
    /** Code machine du serveur (ex. PLAN_LIMIT_REACHED), pour les réactions ciblées. */
    public code?: string,
  ) {
    super(message);
  }
}

function connectionError(error: unknown) {
  // En développement, garder l'aide au diagnostic réseau local (Expo Go + API du PC).
  if (__DEV__) {
    const reason = error instanceof Error ? ` (${error.message})` : "";
    return new ApiError(
      `Impossible de joindre ${API_URL}${reason}. Vérifiez que l'API tourne et que le téléphone est sur le même Wi-Fi.`,
      0,
    );
  }
  return new ApiError(
    "Connexion impossible. Vérifiez votre connexion internet puis réessayez.",
    0,
  );
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const data = parseJson(text);

  if (!response.ok) {
    const body = isRecord(data) ? data : null;
    if (response.status === 401 && body?.code === 'SESSION_INVALID' && authToken) unauthorizedHandler?.();
    if (response.status === 403 && body?.code === 'PREMIUM_ACCESS_REQUIRED') premiumAccessRequiredHandler?.();
    const rawMessage = body?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.filter((part): part is string => typeof part === 'string').join("\n")
      : typeof rawMessage === 'string' ? rawMessage : undefined;
    const retryAfter = response.headers.get('Retry-After');
    const retryAfterSeconds = retryAfter
      ? parseRetryAfter(retryAfter)
      : undefined;
    const code = typeof body?.code === 'string' ? body.code : undefined;
    throw new ApiError(message ?? "Une erreur est survenue.", response.status, retryAfterSeconds, code);
  }
  return data as T;
}

/** Proxys et erreurs serveur peuvent répondre en texte/HTML plutôt qu'en JSON. */
function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Retry-After accepte un nombre de secondes ou une date HTTP. */
function parseRetryAfter(value: string): number | undefined {
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return undefined;
  return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
}

/**
 * Petit client HTTP typé : ajoute le token, sérialise le JSON, remonte des erreurs propres.
 * Tous les appels de l'app passent par ici (un seul endroit à modifier pour gérer les erreurs/refresh).
 */
export async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let response: Response;
    try {
      response = await fetchWithTimeout(`${API_URL}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        // Preserve valid JSON payloads such as `false`, `0` and `null`.
        body: body === undefined ? undefined : JSON.stringify(body),
      }, REQUEST_TIMEOUT_MS);
    } catch (error: unknown) {
      // On ne rejoue que les échecs réseau des lectures ; les erreurs HTTP
      // (4xx/5xx, gérées dans parseResponse) et les écritures sont définitives.
      if (method === "GET" && attempt < GET_MAX_ATTEMPTS) {
        await wait(RETRY_DELAY_MS);
        continue;
      }
      throw connectionError(error);
    }
    return parseResponse<T>(response);
  }
}

/** Envoie un fichier multipart sans fixer Content-Type, pour laisser RN générer le boundary. */
export async function uploadFile<T>(
  path: string,
  file: { uri: string; name: string; type: string; blob?: Blob },
  fields: Record<string, string>,
  fieldName = "audio",
): Promise<T> {
  const form = new FormData();
  if (Platform.OS === "web") {
    let blob = file.blob;
    if (!blob) {
      try {
        const localFile = await fetch(file.uri);
        if (!localFile.ok) throw new Error("Fichier local introuvable.");
        blob = await localFile.blob();
      } catch {
        throw new ApiError("Impossible de lire le fichier sélectionné.", 0);
      }
    }
    form.append(fieldName, blob, file.name);
  } else {
    // Expo's native FormData converter accepts Blob/File objects, not URI descriptors.
    form.append(fieldName, new ExpoFile(file.uri), file.name);
  }
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));

  let response: Response;
  try {
    response = await fetchWithTimeout(`${API_URL}${path}`, {
      method: "POST",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      body: form,
    }, UPLOAD_TIMEOUT_MS);
  } catch (error: unknown) {
    throw connectionError(error);
  }

  return parseResponse<T>(response);
}
