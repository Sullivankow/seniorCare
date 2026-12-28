import { useCallback, useState } from "react";
import { ApiError } from "../api/client";
import { getErrorMessage } from "../utils/errorMessage";

/**
 * Enveloppe une action asynchrone avec état `loading` + `error`.
 * Évite de répéter try/catch/finally dans chaque écran.
 * `errorCode` expose le code serveur (ex. PLAN_LIMIT_REACHED) pour les réactions ciblées.
 */
export function useAsyncAction<Args extends unknown[], R>(
  action: (...args: Args) => Promise<R>,
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const run = useCallback(
    async (...args: Args): Promise<R | undefined> => {
      setLoading(true);
      setError(null);
      setErrorCode(null);
      try {
        return await action(...args);
      } catch (error: unknown) {
        setError(getErrorMessage(error));
        setErrorCode(error instanceof ApiError ? error.code ?? null : null);
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [action],
  );

  return { run, loading, error, errorCode, clearError: () => { setError(null); setErrorCode(null); } };
}
