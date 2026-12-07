import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi, alertsApi } from '../../../src/api/endpoints';
import { SeniorCard } from '../../../src/features/family/SeniorCard';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorSummary } from '../../../src/types';
import { getErrorMessage } from '../../../src/utils/errorMessage';

export default function FamilyAlertsTab() {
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
            <AppText variant="small">ESPACE FAMILLE</AppText>
            <AppText variant="huge">Alertes</AppText>
            <ErrorText message={error} />

            {activeAlerts.map((summary) => (
                <SeniorCard
                    key={summary.senior.id}
                    summary={summary}
                    onOpen={() => router.push({ pathname: '/senior/[id]', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                    onResolveAlert={(alertId) => { void resolve(alertId); }}
                    onManageDay={() => router.push({ pathname: '/senior/[id]/day-plan', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                />
            ))}

            {seniors && activeAlerts.length === 0 && (
                <Card>
                    <AppText variant="title">Aucune alerte active</AppText>
                </Card>
            )}
        </Screen>
    );
}