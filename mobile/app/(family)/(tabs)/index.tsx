import React, { useCallback, useMemo, useState } from 'react';
import { Alert as NativeAlert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, Camera, Check, History, Mic, Phone, Plus } from 'lucide-react-native';
import { Screen, AppText, Card } from '../../../src/components/ui';
import { SeniorCard } from '../../../src/features/family/SeniorCard';
import { EmergencyPanel } from '../../../src/features/family/EmergencyPanel';
import { EmptyCard, ErrorCard, LoadingCard, SeniorAvatar, SeniorChips, StatusPill } from '../../../src/features/family/FamilyUi';
import { dayProgress, firstName, seniorStatus, synthesisSentence } from '../../../src/features/family/familyStatus';
import { familyApi, userApi } from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';
import { radius, spacing } from '../../../src/theme';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { toTelUrl } from '../../../src/utils/phone';
import { PremiumAccessCard } from '../../../src/components/PremiumAccessCard';
import { PlanLockBadge } from '../../../src/components/PlanLockBadge';
import { effectivePlanOf, planAtLeast } from '../../../src/subscription/plans';
import { BetaBadge } from '../../../src/components/BetaBadge';

/** Aujourd'hui : répondre en 3 secondes à « est-ce que tout va bien ? ». */
export default function FamilyToday() {
    const { colors } = useAppearance();
    const { user, updateUser } = useAuth();
    const [items, setItems] = useState<SeniorSummary[] | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        // Le tableau de bord reste gratuit (Essentiel) ; le serveur applique les plafonds.
        try {
            const summaries = await familyApi.listSeniors();
            setItems(summaries);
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

    // Recharger les droits à chaque retour sur l'accueil après un changement admin.
    useFocusEffect(useCallback(() => {
        void load();
        void userApi.me().then(updateUser).catch(() => undefined);
    }, [load, updateUser]));
    useRealtime({
        [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
        [RealtimeEvents.CHECKIN_DELETED]: () => { void load(); },
        [RealtimeEvents.DAILY_ITEM_UPDATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void load(); },
        [RealtimeEvents.ALERT_CREATED]: (p) => {
            void load();
            NativeAlert.alert('URGENCE', `${p.seniorName ?? 'Un proche'} a déclenché une alerte.`);
        },
    });

    const sorted = useMemo(
        () => [...(items ?? [])].sort((a, b) => seniorStatus(a).rank - seniorStatus(b).rank),
        [items],
    );
    const selected = sorted.find((s) => s.senior.id === selectedId) ?? sorted[0] ?? null;
    const others = sorted.filter((s) => s.senior.id !== selected?.senior.id);
    const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

    const openSenior = (summary: SeniorSummary) =>
        router.push({ pathname: '/senior/[id]', params: { id: summary.senior.id, name: summary.senior.fullName } });

    return (
        <Screen
            reserveTabBarSpace
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
            }
        >
            <View style={styles.header}>
                <View style={styles.heading}>
                    <AppText variant="small" color={colors.inkSoft} style={styles.date}>{todayLabel}</AppText>
                    <AppText variant="huge">Bonjour{user ? ` ${firstName(user.fullName)}` : ''}</AppText>
                    {user?.isBetaTester && <BetaBadge />}
                    {items && items.length > 0 && (
                        <AppText color={colors.inkSoft}>{synthesisSentence(items)}</AppText>
                    )}
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ajouter un proche"
                    onPress={() => router.push('/add-senior')}
                    style={({ pressed }) => [styles.addButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
                >
                    <Plus size={22} color={colors.white} />
                </Pressable>
            </View>

            {items === null && !error && <LoadingCard label="Je récupère les nouvelles de vos proches…" />}
            {error && items === null && <ErrorCard message={error} onRetry={() => { void load(); }} />}
            {error && items !== null && <ErrorCard message={error} onRetry={() => { void load(); }} />}

            {effectivePlanOf(user) === 'ESSENTIEL' && <PremiumAccessCard />}

            {items?.length === 0 && (
                <EmptyCard
                    title="Aucun proche suivi pour l'instant"
                    detail="Demandez à votre proche le code affiché sur son écran, puis ajoutez-le ici. Vous recevrez ensuite ses nouvelles chaque jour."
                    actionLabel="Ajouter un proche"
                    onAction={() => router.push('/add-senior')}
                />
            )}

            {selected && (
                <>
                    <SeniorChips summaries={sorted} selectedId={selected.senior.id} onSelect={setSelectedId} />
                    {selected.activeAlert ? (
                        <EmergencyPanel summary={selected} currentUserId={user?.id} onChanged={() => { void load(); }} />
                    ) : (
                        <StatusCard summary={selected} onOpen={() => openSenior(selected)} />
                    )}
                    <QuickActions summary={selected} />
                    <DayTimeline summary={selected} onOpen={() => openSenior(selected)} />
                </>
            )}

            {others.length > 0 && (
                <>
                    <AppText variant="title" style={styles.sectionTitle}>Vos autres proches</AppText>
                    {others.map((summary) => (
                        <SeniorCard key={summary.senior.id} summary={summary} onOpen={() => openSenior(summary)} />
                    ))}
                </>
            )}
        </Screen>
    );
}

function StatusCard({ summary, onOpen }: { readonly summary: SeniorSummary; readonly onOpen: () => void }) {
    const { colors } = useAppearance();
    const status = seniorStatus(summary);
    const progress = dayProgress(summary);
    const background = status.level === 'calm' ? colors.okSoft
        : status.level === 'concern' ? colors.accentRoseSoft : colors.warnSoft;
    return (
        <Card style={[styles.statusCard, { backgroundColor: background, borderColor: colors.line }]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir la fiche de ${summary.senior.fullName}`}
                onPress={onOpen}
                style={({ pressed }) => [styles.statusRow, pressed && styles.pressed]}
            >
                <SeniorAvatar
                    seniorId={summary.senior.id}
                    fullName={summary.senior.fullName}
                    profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
                    size={60}
                />
                <View style={styles.statusText}>
                    <AppText variant="title">{status.title}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{status.detail}</AppText>
                    <StatusPill summary={summary} />
                </View>
            </Pressable>
            <View style={styles.progressRow}>
                {progress.map((slot) => (
                    <View
                        key={slot.label}
                        style={[
                            styles.progressSlot,
                            {
                                backgroundColor: slot.done ? colors.surface : 'transparent',
                                borderColor: slot.done ? colors.ok : colors.line,
                            },
                        ]}
                    >
                        {slot.done
                            ? <Check size={15} color={colors.ok} />
                            : <View style={[styles.progressDot, { backgroundColor: colors.line }]} />}
                        <AppText variant="small" color={slot.done ? colors.ok : colors.inkSoft} style={styles.progressLabel}>
                            {slot.label}{slot.time ? ` · ${slot.time}` : ''}
                        </AppText>
                    </View>
                ))}
            </View>
        </Card>
    );
}

function QuickActions({ summary }: { readonly summary: SeniorSummary }) {
    const { colors } = useAppearance();
    const { user } = useAuth();
    const { width } = useWindowDimensions();
    const name = firstName(summary.senior.fullName);
    // Vocal, photo et agenda exigent une formule payante : verrouillés et
    // désactivés en Essentiel, actifs dès la formule Famille.
    const canDaily = planAtLeast(user, 'FAMILLE');
    // Preserve the former four-card width; the fifth action is reached by swiping.
    const tileWidth = (width - spacing.page * 2 - spacing.sm * 3) / 4;
    const actions: {
        label: string;
        icon: React.ReactNode;
        bg: string;
        disabled?: boolean;
        locked?: boolean;
        hint: string;
        onPress: () => void;
    }[] = [
        {
            label: 'Appeler',
            icon: <Phone size={20} color={colors.accentTeal} />,
            bg: colors.accentTealSoft,
            disabled: !summary.senior.phone,
            hint: summary.senior.phone ? `Appeler ${name}` : `Numéro de ${name} non renseigné`,
            onPress: () => {
                const url = toTelUrl(summary.senior.phone);
                if (url) void Linking.openURL(url).catch(() => undefined);
            },
        },
        {
            label: 'Vocal',
            icon: <Mic size={20} color={colors.accentGreen} />,
            bg: colors.accentGreenSoft,
            locked: !canDaily,
            hint: `Écouter les messages vocaux de ${name}`,
            onPress: () => router.push({ pathname: '/senior/[id]/voice-messages', params: { id: summary.senior.id, name: summary.senior.fullName } }),
        },
        {
            label: 'Photo',
            icon: <Camera size={20} color={colors.accentRose} />,
            bg: colors.accentRoseSoft,
            locked: !canDaily,
            hint: `Envoyer une photo à ${name}`,
            onPress: () => router.push({ pathname: '/senior/[id]/photos', params: { id: summary.senior.id, name: summary.senior.fullName } }),
        },
        {
            label: 'Agenda',
            icon: <CalendarDays size={20} color={colors.accentAmber} />,
            bg: colors.accentAmberSoft,
            locked: !canDaily,
            hint: `Voir l'agenda de ${name}`,
            onPress: () => router.push({ pathname: '/senior/[id]/day-plan', params: { id: summary.senior.id, name: summary.senior.fullName } }),
        },
        {
            label: 'Historique',
            icon: <History size={20} color={colors.primary} />,
            bg: colors.primarySoft,
            hint: `Consulter l'historique des pointages de ${name}`,
            onPress: () => router.push({ pathname: '/senior/[id]/history', params: { id: summary.senior.id, name: summary.senior.fullName } }),
        },
    ];
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.actions}
            accessibilityLabel="Actions rapides pour ce proche"
        >
            {actions.map((action) => {
                const inactive = Boolean(action.disabled) || Boolean(action.locked);
                return (
                    <Pressable
                        key={action.label}
                        accessibilityRole="button"
                        accessibilityLabel={action.locked ? `${action.label}, réservé à la formule Famille` : action.hint}
                        accessibilityState={{ disabled: inactive }}
                        disabled={inactive}
                        onPress={action.onPress}
                        style={({ pressed }) => [
                            styles.actionTile,
                            { width: tileWidth, backgroundColor: colors.surface, borderColor: colors.line, opacity: inactive ? 0.45 : pressed ? 0.72 : 1 },
                        ]}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                            {action.icon}
                            {action.locked && <View style={styles.actionLock}><PlanLockBadge requiredPlan="FAMILLE" size="sm" /></View>}
                        </View>
                        <AppText variant="small" style={styles.actionLabel}>{action.label}</AppText>
                    </Pressable>
                );
            })}
        </ScrollView>
    );
}

function DayTimeline({ summary, onOpen }: { readonly summary: SeniorSummary; readonly onOpen: () => void }) {
    const { colors } = useAppearance();
    const lines: { key: string; text: string; detail?: string }[] = [];
    if (summary.lastCheckIn) {
        lines.push({
            key: 'checkin',
            text: summary.lastCheckIn.status === 'OK' ? 'Pointage « Je vais bien »' : 'Pointage « Pas très en forme »',
            detail: `${new Date(summary.lastCheckIn.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${summary.lastCheckIn.note ? ` · ${summary.lastCheckIn.note}` : ''}`,
        });
    }
    summary.tasksToday.slice(0, 2).forEach((task) => lines.push({
        key: task.id,
        text: task.completed ? `Fait : ${task.title}` : `À faire : ${task.title}`,
        detail: new Date(task.scheduledAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    }));
    const nextAppointment = summary.upcomingAppointments[0];
    if (nextAppointment) {
        lines.push({
            key: nextAppointment.id,
            text: `Rendez-vous : ${nextAppointment.title}`,
            detail: new Date(nextAppointment.scheduledAt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
        });
    }
    return (
        <Card style={styles.timelineCard}>
            <View style={styles.timelineHeader}>
                <AppText variant="title">Sa journée</AppText>
                <Pressable accessibilityRole="button" accessibilityLabel="Tout voir dans la fiche" onPress={onOpen} style={styles.seeAll}>
                    <AppText variant="small" color={colors.primary} style={styles.seeAllText}>Tout voir</AppText>
                </Pressable>
            </View>
            {lines.length === 0 ? (
                <AppText variant="small" color={colors.inkSoft}>Tout est calme aujourd'hui. Rien de prévu pour le moment.</AppText>
            ) : lines.slice(0, 3).map((line) => (
                <View key={line.key} style={styles.timelineRow}>
                    <View style={[styles.timelineDot, { backgroundColor: colors.primary }]} />
                    <View style={styles.timelineText}>
                        <AppText variant="small" color={colors.ink}>{line.text}</AppText>
                        {line.detail ? <AppText variant="small" color={colors.inkSoft}>{line.detail}</AppText> : null}
                    </View>
                </View>
            ))}
        </Card>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    heading: { flex: 1, gap: 4 },
    date: { textTransform: 'capitalize', fontWeight: '600' },
    addButton: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    sectionTitle: { marginTop: spacing.sm },
    statusCard: { gap: spacing.md },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
    statusText: { flex: 1, minWidth: 0, gap: 5 },
    pressed: { opacity: 0.72 },
    progressRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    progressSlot: {
        minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.pill,
    },
    progressDot: { width: 8, height: 8, borderRadius: 4 },
    progressLabel: { fontSize: 12.5, fontWeight: '600' },
    actions: { flexDirection: 'row', gap: spacing.sm },
    actionTile: {
        minHeight: 82, alignItems: 'center', justifyContent: 'center', gap: 8,
        borderWidth: 1, borderRadius: radius.card, paddingVertical: 12,
    },
    actionIcon: { width: 44, height: 44, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    actionLock: { position: 'absolute', top: -7, right: -7 },
    actionLabel: { fontSize: 13.5, fontWeight: '600' },
    timelineCard: { gap: spacing.sm },
    timelineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
    seeAllText: { fontSize: 13.5, fontWeight: '600' },
    timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    timelineDot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
    timelineText: { flex: 1, gap: 1 },
});
