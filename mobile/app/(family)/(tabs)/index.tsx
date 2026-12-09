import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert as NativeAlert, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen, AppText, Button, Card, ErrorText } from '../../../src/components/ui';
import { SeniorCard } from '../../../src/features/family/SeniorCard';
import { familyApi, alertsApi } from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { spacing } from '../../../src/theme';
import { getErrorMessage } from '../../../src/utils/errorMessage';

/** Tableau de bord FAMILLE : l'état de chaque proche, mis à jour en temps réel. */
export default function FamilyHome() {
    const { colors } = useAppearance();
    const { width } = useWindowDimensions();
    const [items, setItems] = useState<SeniorSummary[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        try {
            setItems(await familyApi.listSeniors());
            setError(null);
        } catch (error: unknown) {
            setError(getErrorMessage(error));
        }
    }, []);

    useFocusEffect(useCallback(() => { void load(); }, [load]));

    // Temps réel : on recharge le tableau de bord à chaque évènement + pop-up pour les urgences
    useRealtime({
        [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
        [RealtimeEvents.CHECKIN_DELETED]: () => { void load(); },
        [RealtimeEvents.DAILY_ITEM_UPDATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_CREATED]: (p) => {
            void load();
            NativeAlert.alert('URGENCE', `${p.seniorName ?? 'Un proche'} a déclenché une alerte.`);
        },
    });

    const resolve = async (alertId: string) => {
        try {
            await alertsApi.resolve(alertId);
            void load();
        } catch (error: unknown) {
            setError(getErrorMessage(error));
        }
    };

    const columns = width >= 760 ? 2 : 1;
    const rows = items ? Array.from({ length: Math.ceil(items.length / columns) }, (_, index) => items.slice(index * columns, (index + 1) * columns)) : [];
    const urgentCount = items?.filter(({ activeAlert }) => activeAlert !== null).length ?? 0;
    const needsFollowUpCount = items?.filter(({ activeAlert, checkedInToday, lastCheckIn }) =>
        !activeAlert && (!checkedInToday || lastCheckIn?.status === 'NOT_GREAT'),
    ).length ?? 0;
    const allGoodCount = items ? items.length - urgentCount - needsFollowUpCount : 0;

    return (
        <Screen
            reserveTabBarSpace
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
            }
        >
            <ErrorText message={error} />

            <View style={styles.header}>
                <View style={styles.heading}>
                    <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
                    <AppText variant="huge">Bonjour</AppText>
                    <AppText color={colors.inkSoft}>Voici les nouvelles de vos proches.</AppText>
                </View>
                <Button label="+ Ajouter un proche" onPress={() => router.push('/add-senior')} />
            </View>

            {items && items.length > 0 && (
                <>
                    <View style={styles.overview}>
                        <StatusSummary value={allGoodCount} label="Tout va bien" tone="ok" />
                        <StatusSummary value={needsFollowUpCount} label="À suivre" tone="warn" />
                        <StatusSummary value={urgentCount} label="Urgences" tone="danger" />
                    </View>
                    <View style={styles.sectionHeading}>
                        <View>
                            <AppText variant="title">Vos proches</AppText>
                            <AppText variant="small" color={colors.inkSoft}>{items.length} {items.length > 1 ? 'personnes suivies' : 'personne suivie'}</AppText>
                        </View>
                    </View>
                </>
            )}

            {items === null && !error && <ActivityIndicator color={colors.primary} />}
            {items?.length === 0 && (
                <Card style={styles.emptyState}>
                    <AppText variant="title">Aucun proche suivi</AppText>
                    <AppText>Demandez à votre proche le code affiché sur son écran, puis ajoutez-le ici.</AppText>
                    <Button label="Ajouter un proche" onPress={() => router.push('/add-senior')} />
                </Card>
            )}

            {rows.map((row, rowIndex) => (
                <View key={`row-${rowIndex}`} style={columns === 2 ? styles.gridRow : undefined}>
                    {row.map((s) => (
                        <SeniorCard
                            key={s.senior.id}
                            summary={s}
                            onOpen={() => router.push({ pathname: '/senior/[id]', params: { id: s.senior.id, name: s.senior.fullName } })}
                            onServices={() => router.push({ pathname: '/senior/[id]/services', params: { id: s.senior.id, name: s.senior.fullName } })}
                            onResolveAlert={resolve}
                            onManageDay={() => router.push({ pathname: '/senior/[id]/day-plan', params: { id: s.senior.id, name: s.senior.fullName } })}
                            style={columns === 2 ? styles.gridCard : undefined}
                        />
                    ))}
                </View>
            ))}

        </Screen>
    );
}

function StatusSummary({ value, label, tone }: { readonly value: number; readonly label: string; readonly tone: 'ok' | 'warn' | 'danger' }) {
    const { colors } = useAppearance();
    const color = tone === 'ok' ? colors.ok : tone === 'warn' ? colors.warn : colors.danger;
    const backgroundColor = tone === 'ok' ? colors.okSoft : tone === 'warn' ? colors.warnSoft : colors.dangerSoft;

    return (
        <View style={[styles.statusSummary, { backgroundColor, borderColor: colors.line }]}>
            <AppText variant="title" color={color} style={styles.statusValue}>{value}</AppText>
            <AppText variant="small" color={colors.inkSoft}>{label}</AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    header: { gap: spacing.md, paddingBottom: spacing.sm },
    heading: { gap: spacing.xs },
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
    overview: { flexDirection: 'row', gap: spacing.sm },
    statusSummary: { flex: 1, minHeight: 76, justifyContent: 'center', gap: 2, paddingHorizontal: spacing.sm, borderWidth: 1, borderRadius: 14 },
    statusValue: { fontSize: 24, lineHeight: 29, fontWeight: '700' },
    sectionHeading: { paddingTop: spacing.xs },
    emptyState: { gap: spacing.md, paddingVertical: spacing.lg },
    gridRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.md },
    gridCard: { flex: 1 },
});
