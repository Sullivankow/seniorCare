import React, { useEffect, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Eye, EyeOff } from 'lucide-react-native';
import { Screen, AppText, Button, Input, ErrorText } from '../../src/components/ui';
import { ConsentCheckbox } from '../../src/components/ConsentCheckbox';
import { authApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';

const REMEMBERED_LOGIN_KEY = 'seniorcare.remembered-login';

interface RememberedLogin {
  email: string;
  password: string;
}

function isRememberedLogin(value: unknown): value is RememberedLogin {
  if (typeof value !== 'object' || value === null) return false;
  return 'email' in value && typeof value.email === 'string'
    && 'password' in value && typeof value.password === 'string';
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { colors } = useAppearance();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberPassword, setRememberPassword] = useState(false);
  const [credentialsLoaded, setCredentialsLoaded] = useState(Platform.OS === 'web');
  const [passwordVisible, setPasswordVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;

    void (async () => {
      try {
        const stored = await SecureStore.getItemAsync(REMEMBERED_LOGIN_KEY);
        if (!active || !stored) return;
        const credentials: unknown = JSON.parse(stored);
        if (isRememberedLogin(credentials)) {
          setEmail(credentials.email);
          setPassword(credentials.password);
          setRememberPassword(true);
        } else {
          await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY);
        }
      } catch {
        // Une erreur de stockage ne doit pas empêcher la connexion manuelle.
      } finally {
        if (active) setCredentialsLoaded(true);
      }
    })();

    return () => { active = false; };
  }, []);

  const login = useAsyncAction(async () => {
    const normalizedEmail = email.trim();
    const session = await authApi.login({ email: normalizedEmail, password });
    if (Platform.OS !== 'web') {
      try {
        if (rememberPassword) {
          await SecureStore.setItemAsync(REMEMBERED_LOGIN_KEY, JSON.stringify({ email: normalizedEmail, password }));
        } else {
          await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY);
        }
      } catch {
        // Une connexion valide reste prioritaire sur la mémorisation facultative.
        setRememberPassword(false);
        await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY).catch(() => undefined);
      }
    }
    await signIn(session);
    router.replace('/'); // l'aiguillage (index) choisit l'interface selon le rôle
  });

  const changeRememberPassword = (checked: boolean) => {
    setRememberPassword(checked);
    if (!checked && Platform.OS !== 'web') {
      void SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY).catch(() => undefined);
    }
  };

  return (
    <Screen>
      <AppText variant="huge">SeniorCare</AppText>
      <AppText>Gardez le lien, simplement.</AppText>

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
      {Platform.OS !== 'web' && credentialsLoaded && (
        <ConsentCheckbox
          label="Mémoriser le mot de passe sur cet appareil"
          checked={rememberPassword}
          onChange={changeRememberPassword}
        />
      )}
      <ErrorText message={login.error} />

      <Button label="Se connecter" onPress={() => login.run()} loading={login.loading} disabled={!credentialsLoaded} />
      <Button label="Mot de passe oublié ?" variant="ghost" onPress={() => router.push('/forgot-password')} />
      <Button label="Créer un compte" variant="ghost" onPress={() => router.push('/register')} />
    </Screen>
  );
}
