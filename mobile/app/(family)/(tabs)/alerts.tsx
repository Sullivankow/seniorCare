import React, { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CircleCheck, Phone } from 'lucide-react-native';
import { AppText, Button, Card, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { EmergencyPanel } from '../../../src/features/family/EmergencyPanel';
import { EmptyCard, ErrorCard, LoadingCard, SeniorAvatar } from '../../../src/features/family/FamilyUi';
import { firstName, seniorStatus } from '../../../src/features/family/familyStatus';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';
import { radius, spacing } from '../../../src/theme';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { toTelUrl } from '../../../src/utils/phone';

/**
 * Alertes graduées : urgent (SOS, rouge) → préoccupant (orange doux, appeler)
 * → à surveiller (ambre) → serein (vert doux). Chaque alerte dit quoi faire.
 */
export default function FamilyAlerts() {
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

    const sorted = [...(seniors ?? [])].sort((a, b) => seniorStatus(a).rank - seniorStatus(b).rank);
    const urgent = sorted.filter((s) => s.activeAlert);
    const others = sorted.filter((s) => !s.activeAlert);
    const attention = others.filter((s) => seniorStatus(s).level !== 'calm');
    const calm = others.filter((s) => seniorStatus(s).level === 'calm');

    return (
        <Screen reserveTabBarSpace>
            <View style={styles.heading}>
                <AppText variant="huge">Alertes</AppText>
                <AppText color={colors.inkSoft}>
                    {urgent.length > 0
                        ? 'Une urgence est en cours : agissez depuis le panneau ci-dessous.'
                        : 'Du plus urgent au plus serein. Le rouge ne sert qu\'au SOS.'}
                </AppText>
            </View>

            {seniors === null && !error && <LoadingCard label="Je vérifie les alertes de vos proches…" />}
            {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

            {urgent.map((summary) => (
                <EmergencyPanel
                    key={summary.senior.id}
                    summary={summary}
                    currentUserId={user?.id}
                    onChanged={() => { void load(); }}
                />
            ))}

            {attention.map((summary) => {
                const status = seniorStatus(summary);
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

            {seniors && urgent.length === 0 && attention.length === 0 && (
                <Card style={styles.calmCard}>
                    <CircleCheck size={30} color={colors.ok} />
                    <AppText variant="title">Tout est calme</AppText>
                    <AppText variant="small" color={colors.inkSoft} center>
                        {calm.length > 0
                            ? calm.map((s) => seniorStatus(s).detail).join(' · ')
                            : 'Aucune alerte active pour le moment.'}
                    </AppText>
                </Card>
            )}

            {calm.length > 0 && (urgent.length > 0 || attention.length > 0) && (
                <AppText variant="small" color={colors.inkSoft}>
                    Serein : {calm.map((s) => `${firstName(s.senior.fullName)} va bien`).join(', ')}.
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
