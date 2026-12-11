import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Button, ErrorText, Input, Screen } from '../../src/components/ui';
import { authApi } from '../../src/api/endpoints';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';

export default function ResetPasswordScreen() {
    const params = useLocalSearchParams<{ token?: string | string[] }>();
    const token = typeof params.token === 'string' ? params.token : params.token?.[0];
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [completed, setCompleted] = useState(false);

    const resetPassword = useAsyncAction(async () => {
        if (!token) throw new Error('Lien de réinitialisation invalide.');
        if (password.length < 12) throw new Error('Le nouveau mot de passe doit contenir au moins 12 caractères.');
        if (password !== confirmation) throw new Error('Les deux mots de passe ne correspondent pas.');
        await authApi.resetPassword(token, password);
        setCompleted(true);
    });

    return (
        <Screen>
            <AppText variant="huge">Nouveau mot de passe</AppText>
            {completed ? (
                <>
                    <AppText>Votre mot de passe a été remplacé. Vous pouvez maintenant vous connecter.</AppText>
                    <Button label="Se connecter" onPress={() => router.replace('/login')} />
                </>
            ) : (
                <>
                    {!token && <AppText>Ce lien est incomplet ou invalide. Demandez un nouveau lien.</AppText>}
                    <Input
                        label="Nouveau mot de passe"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoComplete="new-password"
                    />
                    <AppText variant="small">12 caractères minimum.</AppText>
                    <Input
                        label="Confirmer le mot de passe"
                        value={confirmation}
                        onChangeText={setConfirmation}
                        secureTextEntry
                        autoComplete="new-password"
                    />
                    <ErrorText message={resetPassword.error} />
                    <Button
                        label="Réinitialiser"
                        onPress={() => resetPassword.run()}
                        loading={resetPassword.loading}
                        disabled={!token || !password || !confirmation}
                    />
                    <Button label="Retour à la connexion" variant="ghost" onPress={() => router.replace('/login')} />
                </>
            )}
        </Screen>
    );
}
