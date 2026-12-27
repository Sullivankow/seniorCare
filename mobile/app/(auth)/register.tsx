import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { Screen, AppText, Button, Input, ErrorText } from '../../src/components/ui';
import { RoleSelector } from '../../src/components/RoleSelector';
import { authApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';
import { Role } from '../../src/types';
import { ConsentCheckbox } from '../../src/components/ConsentCheckbox';

export default function RegisterScreen() {
  const { signIn } = useAuth();
  const { colors } = useAppearance();
  const [role, setRole] = useState<Role>('SENIOR');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);

  const register = useAsyncAction(async () => {
    if (!termsAccepted || !privacyPolicyAccepted) return;
    const session = await authApi.register({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      ...(role === 'SENIOR' && phone.trim() ? { phone: phone.trim() } : {}),
      password,
      role,
      termsAccepted,
      privacyPolicyAccepted,
    });
    await signIn(session);
    router.replace('/');
  });

  return (
    <Screen>
      <AppText variant="title">Créer un compte</AppText>
      <RoleSelector value={role} onChange={setRole} />

      <Input label="Prénom et nom" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
      <Input label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      {role === 'SENIOR' && (
        <>
          <Input
            label="Téléphone (facultatif)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={30}
            placeholder="06 12 34 56 78"
          />
          <AppText variant="small">
            Ce numéro sera visible par les proches que vous relierez à votre compte. Vous pourrez le modifier plus tard dans votre profil.
          </AppText>
        </>
      )}
      <Input
        label="Mot de passe (12 caractères minimum)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!passwordVisible}
        autoComplete="new-password"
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
      <ConsentCheckbox
        label="J'accepte les conditions d'utilisation."
        checked={termsAccepted}
        onChange={setTermsAccepted}
        linkLabel="Lire les conditions d’utilisation"
        onLinkPress={() => router.push('/terms')}
      />
      <ConsentCheckbox
        label="J'accepte la politique de confidentialité."
        checked={privacyPolicyAccepted}
        onChange={setPrivacyPolicyAccepted}
        linkLabel="Lire la politique de confidentialité"
        onLinkPress={() => router.push('/privacy')}
      />
      <ErrorText message={register.error} />

      <Button
        label="Créer mon compte"
        onPress={() => register.run()}
        loading={register.loading}
        disabled={!termsAccepted || !privacyPolicyAccepted || password.length < 12}
      />
      <Button label="J'ai déjà un compte" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
