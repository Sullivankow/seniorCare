import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, CircleCheck, Phone } from 'lucide-react-native';
import { AppText, Button, Card, Screen } from '../../components/ui';
import { familyApi } from '../../api/endpoints';
import { EmergencyPanel } from './EmergencyPanel';
import { EmptyCard, ErrorCard, LoadingCard, SeniorAvatar } from './FamilyUi';
import { firstName, seniorStatus } from './familyStatus';
import { useRealtime } from '../../hooks/useRealtime';
import { RealtimeEvents } from '../../api/events';
import { SeniorSummary } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { useAuth } from '../../context/AuthContext';
import { radius, spacing } from '../../theme';
import { getErrorMessage } from '../../utils/errorMessage';
import { toTelUrl } from '../../utils/phone';

/**
 * Alertes graduées : urgent (SOS, rouge) → préoccupant (orange doux, appeler)
 * → à surveiller (ambre) → serein (vert doux). Chaque alerte dit quoi faire.
 */
export function FamilyAlertsScreen({ onBack }: { readonly onBack?: () => void }) {
    const { colors } = useAppearance();
    const { user } = useAuth();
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
        [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
        [RealtimeEvents.ALERT_CREATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void load(); },
    });

    // Évalue le statut une seule fois par proche, puis réutilise le résultat
    // pour le tri, les groupes et le rendu des cartes.
    const statusEntries = useMemo(() => (seniors ?? [])
        .map((summary) => ({ summary, status: seniorStatus(summary) }))
        .sort((a, b) => a.status.rank - b.status.rank), [seniors]);
    const urgent = statusEntries.filter(({ summary }) => Boolean(summary.activeAlert));
    const attention = statusEntries.filter(({ summary, status }) => !summary.activeAlert && status.level !== 'calm');
    const calm = statusEntries.filter(({ summary, status }) => !summary.activeAlert && status.level === 'calm');
    const noActiveAlerts = (seniors?.length ?? 0) > 0 && urgent.length === 0 && attention.length === 0;

    return (
        <Screen reserveTabBarSpace>
            {onBack && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retour à Plus"
                    onPress={onBack}
                    style={styles.backButton}
                >
                    <ArrowLeft size={18} color={colors.primary} />
                    <AppText color={colors.primary}>Retour à Plus</AppText>
                </Pressable>
            )}
            <View style={styles.heading}>
                <AppText variant="huge">Alertes</AppText>
                <AppText color={colors.inkSoft}>
                    {urgent.length > 0
                        ? 'Une urgence est en cours : agissez depuis le panneau ci-dessous.'
                        : noActiveAlerts
                            ? 'Aucune alerte en cours.'
                            : 'Du plus urgent au plus serein. Le rouge ne sert qu\'au SOS.'}
                </AppText>
            </View>

            {seniors === null && !error && <LoadingCard label="Je vérifie les alertes de vos proches…" />}
            {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

            {urgent.length > 0 && (
                <AppText variant="title">SOS en cours · {urgent.length}</AppText>
            )}
            {urgent.map(({ summary }) => (
                <EmergencyPanel
                    key={summary.senior.id}
                    summary={summary}
                    currentUserId={user?.id}
                    onChanged={() => { void load(); }}
                />
            ))}

            {attention.length > 0 && (
                <AppText variant="title">À surveiller · {attention.length}</AppText>
            )}
            {attention.map(({ summary, status }) => {
                const background = status.level === 'concern' ? colors.accentRoseSoft : colors.warnSoft;
                const foreground = status.level === 'concern' ? colors.accentRose : colors.warn;
                return (
                    <Card key={summary.senior.id} style={[styles.alertCard, { backgroundColor: background }]}>
                        <View style={styles.alertRow}>
                            <SeniorAvatar
                                seniorId={summary.senior.id}
                                fullName={summary.senior.fullName}
                                profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
                                size={48}
                            />
                            <View style={styles.alertText}>
                                <AppText style={styles.alertTitle}>{status.title}</AppText>
                                <AppText variant="small" color={colors.inkSoft}>{status.detail}</AppText>
                                <AppText variant="small" color={foreground} style={styles.alertAction}>
                                    {status.level === 'concern'
                                        ? `Conseil : appelez ${firstName(summary.senior.fullName)} pour prendre des nouvelles.`
                                        : 'Conseil : attendez le prochain pointage, rien à faire pour l\'instant.'}
                                </AppText>
                            </View>
                        </View>
                        <View style={styles.alertButtons}>
                            {summary.senior.phone ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Appeler ${summary.senior.fullName}`}
                                    onPress={() => {
                                        const url = toTelUrl(summary.senior.phone);
                                        if (url) void Linking.openURL(url).catch(() => undefined);
                                    }}
                                    style={({ pressed }) => [styles.callButton, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.72 : 1 }]}
                                >
                                    <Phone size={17} color={colors.primary} />
                                    <AppText variant="small" color={colors.primary} style={styles.callLabel}>
                                        Appeler {firstName(summary.senior.fullName)}
                                    </AppText>
                                </Pressable>
                            ) : null}
                            <View style={styles.flexButton}>
                                <Button
                                    label="Voir sa fiche"
                                    variant="ghost"
                                    onPress={() => router.push({ pathname: '/senior/[id]', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                                />
                            </View>
                        </View>
                    </Card>
                );
            })}

            {noActiveAlerts && (
                <Card style={styles.calmCard}>
                    <CircleCheck size={30} color={colors.ok} />
                    <AppText variant="title">Tout va bien</AppText>
                    <AppText variant="small" color={colors.inkSoft} center>
                        Aucune alerte en cours pour le moment.
                    </AppText>
                </Card>
            )}

            {calm.length > 0 && (urgent.length > 0 || attention.length > 0) && (
                <AppText variant="small" color={colors.inkSoft}>
                    Sereins : {calm.map(({ summary }) => `${firstName(summary.senior.fullName)} va bien`).join(', ')}.
                </AppText>
            )}

            <Button
                label="Voir les urgences passées"
                variant="ghost"
                onPress={() => router.push('/archive')}
            />
            {seniors?.length === 0 && (
                <EmptyCard
                    title="Aucun proche suivi"
                    detail="Ajoutez un proche pour recevoir ses alertes ici."
                    actionLabel="Ajouter un proche"
                    onAction={() => router.push('/add-senior')}
                />
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    heading: { gap: 4 },
    backButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    alertCard: { gap: spacing.md },
    alertRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    alertText: { flex: 1, gap: 3 },
    alertTitle: { fontSize: 16, fontWeight: '600' },
    alertAction: { fontWeight: '600' },
    alertButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    callButton: {
        minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 16, borderWidth: 1, borderRadius: radius.button,
    },
    callLabel: { fontSize: 14, fontWeight: '600' },
    flexButton: { flexGrow: 1 },
    calmCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
});
