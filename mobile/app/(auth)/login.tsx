import React, { useEffect, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Eye, EyeOff } from 'lucide-react-native';
import { Screen, AppText, Button, Input, ErrorText } from '../../src/components/ui';
import { authApi } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';

const REMEMBERED_LOGIN_KEY = 'izivey.remembered-login';
// Clé historique (ancien nom SeniorCare), supprimée avec la nouvelle.
const LEGACY_REMEMBERED_LOGIN_KEY = 'seniorcare.remembered-login';

export default function LoginScreen() {
  const { signIn, sessionNotice, clearSessionNotice } = useAuth();
  const { colors } = useAppearance();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [credentialsLoaded, setCredentialsLoaded] = useState(Platform.OS === 'web');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // La notice n'est lue qu'une fois : elle disparaît en quittant l'écran.
  useEffect(() => () => clearSessionNotice(), [clearSessionNotice]);

  useEffect(() => {
    if (lockoutUntil === null) return;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutSeconds(remaining);
      if (remaining === 0) setLockoutUntil(null);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [lockoutUntil]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;

    void SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY)
      .catch(() => undefined)
      .finally(() => SecureStore.deleteItemAsync(LEGACY_REMEMBERED_LOGIN_KEY).catch(() => undefined))
      .finally(() => { if (active) setCredentialsLoaded(true); });

    return () => { active = false; };
  }, []);

  const login = useAsyncAction(async () => {
    const normalizedEmail = email.trim().toLowerCase();
    let session: Awaited<ReturnType<typeof authApi.login>>;
    try {
      session = await authApi.login({ email: normalizedEmail, password });
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 429 && error.retryAfterSeconds !== undefined) {
        setLockoutUntil(Date.now() + error.retryAfterSeconds * 1000);
      }
      throw error;
    }
    if (Platform.OS !== 'web') {
      await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY).catch(() => undefined);
      await SecureStore.deleteItemAsync(LEGACY_REMEMBERED_LOGIN_KEY).catch(() => undefined);
    }
    await signIn(session);
    router.replace('/'); // l'aiguillage (index) choisit l'interface selon le rôle
  });

  return (
    <Screen>
      <AppText variant="huge">Izivey</AppText>
      <AppText>Gardez le lien, simplement.</AppText>
      {!!sessionNotice && <AppText>{sessionNotice}</AppText>}

      <Input label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Input
        label="Mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!passwordVisible}
        autoComplete="current-password"
        rightAccessory={(
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            onPress={() => setPasswordVisible((visible) => !visible)}
            hitSlop={8}
          >
            {passwordVisible
              ? <EyeOff size={22} color={colors.inkSoft} />
              : <Eye size={22} color={colors.inkSoft} />}
          </Pressable>
        )}
      />
      <ErrorText message={login.error} />
      {lockoutSeconds > 0 && (
        <AppText color={colors.danger}>
          Vous pourrez réessayer dans {Math.floor(lockoutSeconds / 60)} min {String(lockoutSeconds % 60).padStart(2, '0')} s.
        </AppText>
      )}

      <Button
        label={lockoutSeconds > 0 ? `Réessayer dans ${Math.floor(lockoutSeconds / 60)}:${String(lockoutSeconds % 60).padStart(2, '0')}` : 'Se connecter'}
        onPress={() => { void login.run(); }}
        loading={login.loading}
        disabled={!credentialsLoaded || lockoutSeconds > 0}
      />
      <Button label="Mot de passe oublié ?" variant="ghost" onPress={() => router.push('/forgot-password')} />
      <Button label="Créer un compte" variant="ghost" onPress={() => router.push('/register')} />
    </Screen>
  );
}
