import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert as NativeAlert, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Archive } from 'lucide-react-native';
import { AppText, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { RealtimeEvents } from '../../../src/api/events';
import { ArchivedAlert } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { AlertLocationButton } from '../../../src/features/family/AlertLocationButton';
import { SwipeToDelete } from '../../../src/features/family/SwipeToDelete';
import { formatDateTime } from '../../../src/utils/time';
import { getErrorMessage } from '../../../src/utils/errorMessage';

export default function FamilyArchiveTab() {
    const { colors } = useAppearance();
    const [alerts, setAlerts] = useState<ArchivedAlert[] | null>(null);
    const [deletingAlertId, setDeletingAlertId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setAlerts(await familyApi.archivedAlerts());
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        }
    }, []);

    useFocusEffect(useCallback(() => { void load(); }, [load]));
    useRealtime({
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_DELETED]: () => { void load(); },
    });

    const deleteAlert = async (alert: ArchivedAlert) => {
        setDeletingAlertId(alert.id);
        try {
            await familyApi.deleteArchivedAlert(alert.seniorId, alert.id);
            setAlerts((current) => current?.filter(({ id }) => id !== alert.id) ?? null);
            setError(null);
        } catch (deleteError: unknown) {
            setError(getErrorMessage(deleteError));
        } finally {
            setDeletingAlertId(null);
        }
    };

    const confirmDelete = (alert: ArchivedAlert) => {
        const remove = () => { void deleteAlert(alert); };
        if (Platform.OS === 'web') {
            if (typeof window !== 'undefined' && window.confirm('Supprimer cette urgence traitée ?')) remove();
            return;
        }

        NativeAlert.alert('Supprimer cette urgence ?', 'Cette action est définitive.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: remove },
        ]);
    };

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
            <AppText variant="huge">Archives</AppText>
            <AppText color={colors.inkSoft}>Retrouvez les urgences déjà traitées.</AppText>
            <ErrorText message={error} />

            {alerts === null && !error && <ActivityIndicator color={colors.primary} />}
            {alerts?.map((alert) => (
                <SwipeToDelete
                    key={alert.id}
                    disabled={deletingAlertId !== null}
                    accessibilityLabel="Supprimer cette urgence traitée"
                    onDelete={() => confirmDelete(alert)}
                >
                    <Card style={styles.card}>
                        <View style={styles.cardHeader}>
                            <View style={styles.alertDetails}>
                                <AppText variant="title">{alert.senior.fullName}</AppText>
                                <AppText variant="small" color={colors.inkSoft}>
                                    Urgence traitée · {formatDateTime(alert.resolvedAt ?? alert.createdAt)}
                                </AppText>
                            </View>
                        </View>
                        {alert.message ? <AppText>{alert.message}</AppText> : null}
                        <AlertLocationButton alert={alert} />
                    </Card>
                </SwipeToDelete>
            ))}

            {alerts?.length === 0 && (
                <Card style={styles.emptyState}>
                    <Archive size={24} color={colors.inkSoft} />
                    <AppText variant="title">Aucune archive pour le moment</AppText>
                    <AppText variant="small" color={colors.inkSoft} center>Les urgences clôturées par vos proches seront conservées ici.</AppText>
                </Card>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
    card: { gap: 12 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    alertDetails: { flex: 1, gap: 4 },
    emptyState: { alignItems: 'center', gap: 8, paddingVertical: 24 },
});
