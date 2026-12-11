import React, { useEffect, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Eye, EyeOff } from 'lucide-react-native';
import { Screen, AppText, Button, Input, ErrorText } from '../../src/components/ui';
import { authApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';

const REMEMBERED_LOGIN_KEY = 'seniorcare.remembered-login';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { colors } = useAppearance();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [credentialsLoaded, setCredentialsLoaded] = useState(Platform.OS === 'web');
  const [passwordVisible, setPasswordVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;

    void SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY)
      .catch(() => undefined)
      .finally(() => { if (active) setCredentialsLoaded(true); });

    return () => { active = false; };
  }, []);

  const login = useAsyncAction(async () => {
    const normalizedEmail = email.trim();
    const session = await authApi.login({ email: normalizedEmail, password });
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(REMEMBERED_LOGIN_KEY).catch(() => undefined);
    await signIn(session);
    router.replace('/'); // l'aiguillage (index) choisit l'interface selon le rôle
  });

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
      <ErrorText message={login.error} />

      <Button label="Se connecter" onPress={() => login.run()} loading={login.loading} disabled={!credentialsLoaded} />
      <Button label="Mot de passe oublié ?" variant="ghost" onPress={() => router.push('/forgot-password')} />
      <Button label="Créer un compte" variant="ghost" onPress={() => router.push('/register')} />
    </Screen>
  );
}
