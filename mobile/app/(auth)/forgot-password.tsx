import React, { useState } from 'react';
import { router } from 'expo-router';
import { AppText, Button, ErrorText, Input, Screen } from '../../src/components/ui';
import { authApi } from '../../src/api/endpoints';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';

export default function ForgotPasswordScreen() {
    const [email, setEmail] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const requestReset = useAsyncAction(async () => {
        await authApi.forgotPassword(email.trim().toLowerCase());
        setSubmitted(true);
    });

    return (
        <Screen>
            <AppText variant="huge">Mot de passe oublié</AppText>
            {submitted ? (
                <>
                    <AppText>
                        Si ce compte existe, un lien de réinitialisation valable 15 minutes a été envoyé par e-mail.
                    </AppText>
                    <Button label="Retour à la connexion" onPress={() => router.replace('/login')} />
                </>
            ) : (
                <>
                    <AppText>Indiquez l’adresse e-mail utilisée pour votre compte senior ou famille.</AppText>
                    <Input
                        label="Adresse e-mail"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoComplete="email"
                    />
                    <ErrorText message={requestReset.error} />
                    <Button
                        label="Envoyer le lien"
                        onPress={() => requestReset.run()}
                        loading={requestReset.loading}
                        disabled={!email.trim()}
                    />
                    <Button label="Retour" variant="ghost" onPress={() => router.back()} />
                </>
            )}
        </Screen>
    );
}
