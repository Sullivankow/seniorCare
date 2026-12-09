import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Button, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { SeniorSummary } from '../../../src/types';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { useAppearance } from '../../../src/context/AppearanceContext';

export default function FamilyPhotosTab() {
    const { colors } = useAppearance();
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
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
            <AppText variant="huge">Partager un souvenir</AppText>
            <AppText color={colors.inkSoft}>Choisissez un proche pour lui envoyer une photo ou un petit mot.</AppText>
            <ErrorText message={error} />

            {seniors === null && !error && <ActivityIndicator color={colors.primary} />}
            {seniors?.map(({ senior }) => (
                <Card key={senior.id}>
                    <AppText variant="title">{senior.fullName}</AppText>
                    <Button
                        label="Ouvrir son album photo"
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

const styles = StyleSheet.create({
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
});
