import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { EmptyCard, ErrorCard, LoadingCard, SeniorChips } from '../../../src/features/family/FamilyUi';
import { SharedCalendar } from '../../../src/features/calendar/SharedCalendar';
import { firstName, seniorStatus } from '../../../src/features/family/familyStatus';
import { getErrorMessage } from '../../../src/utils/errorMessage';

/** Agenda famille : semaine en liste par défaut, mois en option, « Je m'en occupe » sur chaque élément. */
export default function FamilyAgendaTab() {
    const { colors } = useAppearance();
    const [seniors, setSeniors] = useState<SeniorSummary[] | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const summaries = await familyApi.listSeniors();
            setSeniors(summaries);
            setSelectedId((current) =>
                summaries.some((s) => s.senior.id === current)
                    ? current
                    : [...summaries].sort((a, b) => seniorStatus(a).rank - seniorStatus(b).rank)[0]?.senior.id ?? null,
            );
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        }
    }, []);

    useFocusEffect(useCallback(() => { void load(); }, [load]));
    const selected = seniors?.find((s) => s.senior.id === selectedId) ?? seniors?.[0] ?? null;

    if (!selected) {
        return (
            <Screen reserveTabBarSpace>
                <View style={styles.heading}>
                    <AppText variant="huge">Agenda</AppText>
                    <AppText color={colors.inkSoft}>Rendez-vous et tâches partagés avec vos proches.</AppText>
                </View>
                {seniors === null && !error && <LoadingCard label="Je récupère vos proches…" />}
                {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}
                {seniors?.length === 0 && (
                    <EmptyCard
                        title="Aucun proche suivi"
                        detail="Ajoutez un proche pour partager son agenda."
                        actionLabel="Ajouter un proche"
                        onAction={() => router.push('/add-senior')}
                    />
                )}
            </Screen>
        );
    }

    return (
        <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.bg }]}>
            <View style={[styles.header, { backgroundColor: colors.bg }]}>
                <AppText variant="huge">Agenda</AppText>
                <AppText color={colors.inkSoft}>
                    La semaine de {firstName(selected.senior.fullName)}, partagée avec toute la famille.
                </AppText>
                <SeniorChips summaries={seniors ?? []} selectedId={selected.senior.id} onSelect={setSelectedId} />
            </View>
            <SharedCalendar
                key={selected.senior.id}
                seniorId={selected.senior.id}
                seniorName={selected.senior.fullName}
                actor="family"
                embedded
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    heading: { gap: 4 },
    header: { paddingHorizontal: 22, paddingTop: 8, gap: 8 },
});
