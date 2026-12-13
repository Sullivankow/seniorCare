import React, { useCallback, useState } from 'react';
import { Alert as NativeAlert, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { AppText, Card, Screen } from '../../src/components/ui';
import { familyApi } from '../../src/api/endpoints';
import { RealtimeEvents } from '../../src/api/events';
import { ArchivedAlert } from '../../src/types';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useRealtime } from '../../src/hooks/useRealtime';
import { AlertLocationButton } from '../../src/features/family/AlertLocationButton';
import { EmptyCard, ErrorCard, LoadingCard, QuietDeleteButton } from '../../src/features/family/FamilyUi';
import { formatDateTime } from '../../src/utils/time';
import { getErrorMessage } from '../../src/utils/errorMessage';
import { spacing } from '../../src/theme';

/** Urgences passées : clôture racontée, suppression visible sans swipe obligatoire. */
export default function FamilyArchive() {
    const { colors } = useAppearance();
    const [alerts, setAlerts] = useState<ArchivedAlert[] | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        setRefreshing(true);
        try {
            setAlerts(await familyApi.archivedAlerts());
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        } finally {
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { void load(); }, [load]));
    useRealtime({
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_DELETED]: () => { void load(); },
    });

    const deleteAlert = async (alert: ArchivedAlert) => {
        setDeletingId(alert.id);
        try {
            await familyApi.deleteArchivedAlert(alert.seniorId, alert.id);
            setAlerts((current) => current?.filter(({ id }) => id !== alert.id) ?? null);
            setError(null);
        } catch (deleteError: unknown) {
            setError(getErrorMessage(deleteError));
        } finally {
            setDeletingId(null);
        }
    };

    const confirmDelete = (alert: ArchivedAlert) => {
        const remove = () => { void deleteAlert(alert); };
        if (Platform.OS === 'web') {
            if (typeof window !== 'undefined' && window.confirm('Supprimer cette urgence passée ?')) remove();
            return;
        }
        NativeAlert.alert('Supprimer cette urgence passée ?', 'Cette action est définitive.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: remove },
        ]);
    };

    return (
        <Screen
            reserveTabBarSpace
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => { void load(); }}
                    tintColor={colors.primary}
                />
            }
        >
            <View style={styles.heading}>
                <AppText variant="huge">Urgences passées</AppText>
                <AppText color={colors.inkSoft}>Les SOS clôturés, avec qui s'en est occupé.</AppText>
            </View>

            {alerts === null && !error && <LoadingCard label="Je récupère l'historique des urgences…" />}
            {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

            {alerts?.map((alert) => (
                <Card key={alert.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                        <CircleCheck size={22} color={colors.ok} />
                        <View style={styles.details}>
                            <AppText style={styles.name}>{alert.senior.fullName}</AppText>
                            <AppText variant="small" color={colors.inkSoft}>
                                SOS le {formatDateTime(alert.createdAt)}
                                {alert.resolvedAt ? ` · clôturée le ${formatDateTime(alert.resolvedAt)}` : ''}
                            </AppText>
                            {alert.handledByName ? (
                                <AppText variant="small" color={colors.inkSoft}>
                                    Prise en charge par {alert.handledByName}
                                </AppText>
                            ) : null}
                        </View>
                    </View>
                    {alert.message ? <AppText>« {alert.message} »</AppText> : null}
                    <AlertLocationButton alert={alert} />
                    <QuietDeleteButton
                        label="Supprimer de l'historique"
                        loading={deletingId === alert.id}
                        disabled={deletingId !== null}
                        onPress={() => confirmDelete(alert)}
                    />
                </Card>
            ))}

            {alerts?.length === 0 && (
                <EmptyCard
                    title="Aucune urgence passée"
                    detail="Tout est calme. Les SOS clôturés seront conservés ici."
                />
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    heading: { gap: 4 },
    card: { gap: spacing.sm },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    details: { flex: 1, gap: 2 },
    name: { fontSize: 16, fontWeight: '600' },
});
