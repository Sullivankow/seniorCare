import React, { useState } from 'react';
import { router } from 'expo-router';
import { Screen, AppText, Button, Input, ErrorText } from '../../src/components/ui';
import { RoleSelector } from '../../src/components/RoleSelector';
import { authApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';
import { Role } from '../../src/types';
import { ConsentCheckbox } from '../../src/components/ConsentCheckbox';

export default function RegisterScreen() {
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>('SENIOR');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);

  const register = useAsyncAction(async () => {
    if (!termsAccepted || !privacyPolicyAccepted) return;
    const session = await authApi.register({
      fullName: fullName.trim(),
      email: email.trim(),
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
      <Input label="Mot de passe (12 caractères minimum)" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <ConsentCheckbox
        label="J'accepte les conditions d'utilisation."
        checked={termsAccepted}
        onChange={setTermsAccepted}
      />
      <ConsentCheckbox
        label="J'accepte la politique de confidentialité."
        checked={privacyPolicyAccepted}
        onChange={setPrivacyPolicyAccepted}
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
