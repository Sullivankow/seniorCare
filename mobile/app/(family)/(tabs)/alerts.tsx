import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { AppText, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi, alertsApi } from '../../../src/api/endpoints';
import { SeniorCard } from '../../../src/features/family/SeniorCard';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { getErrorMessage } from '../../../src/utils/errorMessage';

export default function FamilyAlertsTab() {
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
    useRealtime({
        [RealtimeEvents.DAILY_ITEM_UPDATED]: () => { void load(); },
        [RealtimeEvents.ALERT_CREATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
    });

    const activeAlerts = seniors?.filter(({ activeAlert }) => activeAlert !== null) ?? [];

    const resolve = async (alertId: string) => {
        try {
            await alertsApi.resolve(alertId);
            void load();
        } catch (resolveError: unknown) {
            setError(getErrorMessage(resolveError));
        }
    };

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
            <AppText variant="huge">Alertes</AppText>
            <AppText color={colors.inkSoft}>Les alertes actives de vos proches apparaissent ici.</AppText>
            <ErrorText message={error} />

            {seniors === null && !error && <ActivityIndicator color={colors.primary} />}
            {activeAlerts.length > 0 && <AppText variant="small" color={colors.inkSoft}>{activeAlerts.length} alerte{activeAlerts.length > 1 ? 's' : ''} à traiter</AppText>}
            {activeAlerts.map((summary) => (
                <SeniorCard
                    key={summary.senior.id}
                    summary={summary}
                    onOpen={() => router.push({ pathname: '/senior/[id]', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                    onServices={() => router.push({ pathname: '/senior/[id]/services', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                    onResolveAlert={(alertId) => { void resolve(alertId); }}
                    onManageDay={() => router.push({ pathname: '/senior/[id]/day-plan', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                />
            ))}

            {seniors && activeAlerts.length === 0 && (
                <Card>
                    <View style={styles.emptyState}>
                        <CircleCheck size={30} color={colors.ok} />
                        <AppText variant="title">Tout est calme</AppText>
                        <AppText variant="small" color={colors.inkSoft} center>Aucune alerte active pour le moment. Les nouveaux signalements apparaîtront ici.</AppText>
                    </View>
                </Card>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
    emptyState: { alignItems: 'center', gap: 8, paddingVertical: 16 },
});
