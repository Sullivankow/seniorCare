import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthResponse, User } from '../types';
import { setAuthToken, setUnauthorizedHandler } from '../api/client';
import { registerPushToken, unregisterPushToken } from '../services/pushRegistration';
import { clearAllLocalNotifications } from '../services/notificationBadge';
import { authApi, userApi } from '../api/endpoints';

const STORAGE_KEY = 'izivey.session';
// Clé historique (ancien nom SeniorCare) : relue une fois pour migrer les sessions existantes.
const LEGACY_STORAGE_KEY = 'seniorcare.session';
const REMEMBERED_LOGIN_KEY = 'izivey.remembered-login';
const LEGACY_REMEMBERED_LOGIN_KEY = 'seniorcare.remembered-login';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  /** true tant que la session sauvegardée n'a pas été relue au démarrage. */
  loading: boolean;
  /** Message expliquant une déconnexion subie (session expirée), affiché au login. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  signIn: (session: AuthResponse) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: User) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Valide la session persistée : un stockage corrompu repart déconnecté. */
function isStoredSession(value: unknown): value is AuthResponse {
  return (
    typeof value === 'object' && value !== null
    && typeof (value as AuthResponse).accessToken === 'string'
    && typeof (value as AuthResponse).user?.id === 'string'
  );
}

/** Gère la session (token + profil) et la persiste de façon sécurisée sur le téléphone. */
export function AuthProvider({ children }: { readonly children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  /** Mémorise le profil rechargé avec son token (droits premium inclus). */
  const storeSessionUser = useCallback(async (accessToken: string, currentUser: User) => {
    setUser(currentUser);
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify({ accessToken, user: currentUser }));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setToken(null);
      setUser(null);
      // La 401 peut survenir hors action (restauration, retour au premier plan) :
      // expliquer la déconnexion au lieu de renvoyer silencieusement au login.
      setSessionNotice('Votre session a expiré. Reconnectez-vous pour continuer.');
      void SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => undefined);
      void SecureStore.deleteItemAsync(LEGACY_STORAGE_KEY).catch(() => undefined);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Au démarrage : on restaure la session si elle existe (le senior reste connecté)
  useEffect(() => {
    void (async () => {
      try {
        // Supprime le mot de passe mémorisé par les anciennes versions de l'app.
        await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY).catch(() => undefined);
        await SecureStore.deleteItemAsync(LEGACY_REMEMBERED_LOGIN_KEY).catch(() => undefined);
        let raw = await SecureStore.getItemAsync(STORAGE_KEY);
        if (!raw) {
          // Migration depuis l'ancien nom : la session existante est reprise puis déplacée.
          const legacy = await SecureStore.getItemAsync(LEGACY_STORAGE_KEY).catch(() => null);
          if (legacy) {
            raw = legacy;
            await SecureStore.setItemAsync(STORAGE_KEY, legacy).catch(() => undefined);
            await SecureStore.deleteItemAsync(LEGACY_STORAGE_KEY).catch(() => undefined);
          }
        }
        if (raw) {
          const session: unknown = JSON.parse(raw);
          if (!isStoredSession(session)) {
            await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => undefined);
          } else {
            setAuthToken(session.accessToken);
            setToken(session.accessToken);
            // Recharger les droits premium au démarrage: une révocation bêta admin
            // doit être appliquée même si l'application conservait une session locale.
            try {
              await storeSessionUser(session.accessToken, await userApi.me());
            } catch {
              // Une panne momentanée ne déconnecte pas; l'API reste l'autorité pour les opérations protégées.
              setUser(session.user);
            }
          }
        }
      } catch {
        // Une session illisible ou un stockage indisponible laisse l'utilisateur déconnecté.
      } finally {
        setLoading(false);
      }
    })();
  }, [storeSessionUser]);

  useEffect(() => {
    const userId = user?.id;
    if (loading || !userId) return;
    // L'indisponibilité des push ne doit jamais bloquer l'accès à l'application.
    void registerPushToken(userId).catch(() => undefined);
  }, [loading, token, user?.id]);

  useEffect(() => {
    if (!user?.id || !token) return;
    const refreshEntitlements = () => {
      void userApi.me()
        .then((currentUser) => storeSessionUser(token, currentUser))
        .catch(() => {
          // Le cache local reste disponible pendant une interruption réseau; l'API protège chaque service.
        });
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshEntitlements();
    });
    return () => subscription.remove();
  }, [token, user?.id, storeSessionUser]);

  const signIn = useCallback(async (session: AuthResponse) => {
    setAuthToken(session.accessToken);
    setToken(session.accessToken);
    setUser(session.user);
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
  }, []);

  const signOut = useCallback(async () => {
    if (user) {
      await authApi.logout().catch(() => undefined);
    }
    if (user) {
      await unregisterPushToken(user.id).catch(() => undefined);
    }
    // Les rappels planifiés et le badge meurent avec la session (aussi après suppression de compte).
    await clearAllLocalNotifications().catch(() => undefined);
    setAuthToken(null);
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    await SecureStore.deleteItemAsync(LEGACY_STORAGE_KEY).catch(() => undefined);
  }, [user]);

  const updateUser = useCallback(async (updatedUser: User) => {
    setUser(updatedUser);
    if (token) {
      await SecureStore.setItemAsync(
        STORAGE_KEY,
        JSON.stringify({ accessToken: token, user: updatedUser }),
      );
    }
  }, [token]);

  const value = useMemo(() => ({ user, token, loading, sessionNotice, clearSessionNotice, signIn, signOut, updateUser }), [user, token, loading, sessionNotice, clearSessionNotice, signIn, signOut, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
