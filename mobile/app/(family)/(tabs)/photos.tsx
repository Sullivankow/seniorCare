import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Button, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { SeniorSummary } from '../../../src/types';
import { getErrorMessage } from '../../../src/utils/errorMessage';

export default function FamilyPhotosTab() {
    const [seniors, setSeniors] = useState<SeniorSummary[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setSeniors(await familyApi.listSeniors());
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        }
    }, []);

    useFocusEffect(useCallback(() => { void load(); }, [load]));

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="small">ESPACE FAMILLE</AppText>
            <AppText variant="huge">Envoyer une photo</AppText>
            <ErrorText message={error} />

            {seniors?.map(({ senior }) => (
                <Card key={senior.id}>
                    <AppText variant="title">{senior.fullName}</AppText>
                    <Button
                        label="Choisir ce proche"
                        onPress={() => router.push({ pathname: '/senior/[id]/photos', params: { id: senior.id, name: senior.fullName } })}
                    />
                </Card>
            ))}

            {seniors?.length === 0 && (
                <Card>
                    <AppText variant="title">Aucun proche associé</AppText>
                    <Button label="Ajouter un proche" onPress={() => router.push('/add-senior')} />
                </Card>
            )}
        </Screen>
    );
}