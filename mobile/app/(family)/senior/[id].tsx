import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
    CalendarDays, Camera, ChevronRight, ClipboardList, FileText, Heart,
    HeartPulse, Mic, Phone, Siren, Stethoscope,
} from 'lucide-react-native';
import { Screen, AppText, Card } from '../../../src/components/ui';
import {
    familyApi, familyPhotosApi, medicationsApi, prescriptionsApi,
    specialistsApi, voiceMessagesApi,
} from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { formatDateTime, timeAgo } from '../../../src/utils/time';
import {
    Alert, CheckIn, DailyItem, FamilyPhoto, Medication, Prescription,
    SeniorSummary, Specialist, VoiceMessage,
} from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { confirmDestructiveAction } from '../../../src/utils/confirmDestructiveAction';
import { VoiceMessageList } from '../../../src/features/family/VoiceMessageList';
import { AlertLocationButton } from '../../../src/features/family/AlertLocationButton';
import { EmergencyPanel } from '../../../src/features/family/EmergencyPanel';
import {
    EmptyCard, ErrorCard, LoadingCard, QuietDeleteButton, SeniorAvatar, StatusPill,
} from '../../../src/features/family/FamilyUi';
import { firstName, seniorStatus } from '../../../src/features/family/familyStatus';
import { PhotoImage } from '../../../src/features/photos/PhotoImage';
import { PremiumAccessCard } from '../../../src/components/PremiumAccessCard';
import { PlanLockBadge } from '../../../src/components/PlanLockBadge';
import { planAtLeast, planDisplayName } from '../../../src/subscription/plans';
import { radius, spacing } from '../../../src/theme';

type Entry =
    | { kind: 'checkin'; id: string; at: string; data: CheckIn }
    | { kind: 'alert'; id: string; at: string; data: Alert }
    | { kind: 'voice'; id: string; at: string; data: VoiceMessage }
    | { kind: 'photo'; id: string; at: string; data: FamilyPhoto };

/**
 * Fiche du proche : statut, journée racontée en timeline, souvenirs,
 * dossier vivant en tuiles. Remplace l'ancien écran Services.
 */
export default function SeniorFicheScreen() {
    const { id, name, alertId } = useLocalSearchParams<{ id: string; name?: string; alertId?: string }>();
    const { colors } = useAppearance();
    const { user } = useAuth();
    const [summary, setSummary] = useState<SeniorSummary | null>(null);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [photos, setPhotos] = useState<FamilyPhoto[]>([]);
    const [medications, setMedications] = useState<Medication[]>([]);
    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [specialists, setSpecialists] = useState<Specialist[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deletingCheckInId, setDeletingCheckInId] = useState<string | null>(null);
    // Les appels payants ne partent que si la formule les ouvre : la fiche reste
    // utilisable en Essentiel (pointages, alertes) au lieu de renvoyer aux formules.
    const canDaily = planAtLeast(user, 'FAMILLE');
    const canHealth = planAtLeast(user, 'FAMILLE_PLUS');

    const load = useCallback(async () => {
        try {
            const [summaries, checkins, alerts, voices, loadedPhotos, meds, docs, docs2] = await Promise.all([
                familyApi.listSeniors(),
                familyApi.checkins(id),
                familyApi.alerts(id),
                canDaily ? voiceMessagesApi.listForFamily(id) : Promise.resolve([] as VoiceMessage[]),
                canDaily ? familyPhotosApi.listForFamily(id) : Promise.resolve([] as FamilyPhoto[]),
                canHealth ? medicationsApi.list(id).catch(() => [] as Medication[]) : Promise.resolve([] as Medication[]),
                canHealth ? prescriptionsApi.list(id).catch(() => [] as Prescription[]) : Promise.resolve([] as Prescription[]),
                canHealth ? specialistsApi.list(id).catch(() => [] as Specialist[]) : Promise.resolve([] as Specialist[]),
            ]);
            setSummary(summaries.find((s) => s.senior.id === id) ?? null);
            const merged: Entry[] = [
                ...checkins.map((c): Entry => ({ kind: 'checkin', id: c.id, at: c.createdAt, data: c })),
                ...alerts.map((a): Entry => ({ kind: 'alert', id: a.id, at: a.createdAt, data: a })),
                ...voices.map((v): Entry => ({ kind: 'voice', id: v.id, at: v.createdAt, data: v })),
                ...loadedPhotos.map((p): Entry => ({ kind: 'photo', id: p.id, at: p.createdAt, data: p })),
            ].sort((x, y) => (x.at < y.at ? 1 : -1));
            setEntries(merged);
            setPhotos(loadedPhotos);
            setMedications(meds);
            setPrescriptions(docs);
            setSpecialists(docs2);
            setLoaded(true);
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
            setLoaded(true);
        }
    }, [id, canDaily, canHealth]);

    useFocusEffect(useCallback(() => { void load(); }, [load]));
    useRealtime({
        [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
        [RealtimeEvents.CHECKIN_DELETED]: () => { void load(); },
        [RealtimeEvents.ALERT_CREATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void load(); },
        [RealtimeEvents.ALERT_DELETED]: () => { void load(); },
        [RealtimeEvents.VOICE_MESSAGE_CREATED]: () => { void load(); },
        [RealtimeEvents.VOICE_MESSAGE_DELETED]: () => { void load(); },
        [RealtimeEvents.PHOTO_CREATED]: () => { void load(); },
        [RealtimeEvents.PHOTO_REACTION_UPDATED]: () => { void load(); },
        [RealtimeEvents.PHOTO_DELETED]: () => { void load(); },
        [RealtimeEvents.DAILY_ITEM_UPDATED]: () => { void load(); },
    });

    const deleteCheckIn = async (checkIn: CheckIn) => {
        setDeletingCheckInId(checkIn.id);
        try {
            await familyApi.deleteCheckIn(id, checkIn.id);
            setEntries((current) => current.filter((entry) => entry.id !== checkIn.id));
            setError(null);
        } catch (deleteError: unknown) {
            setError(getErrorMessage(deleteError));
        } finally {
            setDeletingCheckInId(null);
        }
    };

    const confirmDeleteCheckIn = (checkIn: CheckIn) => {
        const onConfirm = () => { void deleteCheckIn(checkIn); };
        confirmDestructiveAction('Supprimer ce pointage ?', 'Cette action est définitive.', onConfirm);
    };

    const grouped = useMemo(() => {
        const groups = new Map<string, Entry[]>();
        entries.slice(0, 40).forEach((entry) => {
            const key = dayLabel(entry.at);
            groups.set(key, [...(groups.get(key) ?? []), entry]);
        });
        return [...groups.entries()];
    }, [entries]);

    const displayName = summary?.senior.fullName ?? name ?? 'Votre proche';
    const status = summary ? seniorStatus(summary) : null;
    const nextAppointment: DailyItem | undefined = summary?.upcomingAppointments[0];
    const nextDose = nextMedicationDose(medications);
    const nextRenewal = prescriptions
        .filter((p) => p.renewalDate)
        .sort((a, b) => (a.renewalDate ?? '').localeCompare(b.renewalDate ?? ''))[0];
    const mainDoctor = specialists[0];

    const go = (route: string) =>
        router.push({ pathname: route as never, params: { id, name: displayName } });

    return (
        <Screen>
            <Stack.Screen options={{ title: displayName, headerRight: () => null }} />

            {!loaded && <LoadingCard label={`Je récupère les nouvelles de ${firstName(displayName)}…`} />}
            {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

            {summary && status && (
                <Card style={styles.headerCard}>
                    <View style={styles.headerRow}>
                        <SeniorAvatar
                            seniorId={summary.senior.id}
                            fullName={summary.senior.fullName}
                            profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
                            size={64}
                        />
                        <View style={styles.headerText}>
                            <AppText variant="title">{status.title}</AppText>
                            <AppText variant="small" color={colors.inkSoft}>{status.detail}</AppText>
                        </View>
                        <StatusPill summary={summary} />
                    </View>
                    <View style={styles.headerActions}>
                        {summary.senior.phone ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Appeler ${displayName}`}
                                onPress={() => { void Linking.openURL(`tel:${summary.senior.phone}`).catch(() => undefined); }}
                                style={({ pressed }) => [styles.headerAction, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
                            >
                                <Phone size={17} color={colors.white} />
                                <AppText variant="small" color={colors.white} style={styles.headerActionText}>
                                    Appeler {firstName(displayName)}
                                </AppText>
                            </Pressable>
                        ) : null}
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Envoyer une photo à ${displayName}`}
                            onPress={() => go('/senior/[id]/photos')}
                            style={({ pressed }) => [styles.headerAction, styles.headerActionGhost, { borderColor: colors.line, backgroundColor: colors.surface, opacity: pressed ? 0.72 : 1 }]}
                        >
                            <Camera size={17} color={colors.primary} />
                            <AppText variant="small" color={colors.primary} style={styles.headerActionText}>Photo</AppText>
                            {!canDaily && <PlanLockBadge requiredPlan="FAMILLE" size="sm" />}
                        </Pressable>
                    </View>
                </Card>
            )}

            {summary?.activeAlert && (
                <EmergencyPanel summary={summary} currentUserId={user?.id} onChanged={() => { void load(); }} />
            )}

            {!canDaily && <PremiumAccessCard />}

            {loaded && (
                <>
                    <AppText variant="title" style={styles.sectionTitle}>Sa journée racontée</AppText>
                    {grouped.length === 0 ? (
                        <EmptyCard
                            title="Tout est calme"
                            detail={`Aucun évènement pour l'instant. Les pointages, vocaux et photos de ${firstName(displayName)} apparaîtront ici.`}
                        />
                    ) : grouped.map(([label, dayEntries]) => (
                        <View key={label} style={styles.dayGroup}>
                            <AppText variant="small" color={colors.inkSoft} style={styles.dayLabel}>{label}</AppText>
                            {dayEntries.map((entry) => (
                                <TimelineEntry
                                    key={`${entry.kind}-${entry.id}`}
                                    entry={entry}
                                    highlighted={entry.id === alertId}
                                    seniorName={displayName}
                                    deleting={deletingCheckInId === entry.id}
                                    onDeleteCheckIn={confirmDeleteCheckIn}
                                    onVoiceDeleted={(voiceId) =>
                                        setEntries((current) => current.filter((e) => e.id !== voiceId))}
                                />
                            ))}
                        </View>
                    ))}

                    {photos.length > 0 && (
                        <>
                            <View style={styles.sectionHeader}>
                                <AppText variant="title">Souvenirs récents</AppText>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Tout l'album"
                                    onPress={() => go('/senior/[id]/photos')}
                                    style={styles.seeAll}
                                >
                                    <AppText variant="small" color={colors.primary} style={styles.seeAllText}>Tout l'album</AppText>
                                </Pressable>
                            </View>
                            <View style={styles.photoRow}>
                                {photos.slice(0, 3).map((photo) => (
                                    <Pressable
                                        key={photo.id}
                                        accessibilityRole="button"
                                        accessibilityLabel={photo.caption || 'Ouvrir l’album photo'}
                                        onPress={() => go('/senior/[id]/photos')}
                                        style={styles.photoTile}
                                    >
                                        <PhotoImage photoId={photo.id} label={photo.caption || 'Photo de famille'} height={104} />
                                        {photo.likedAt ? (
                                            <View style={[styles.likedBadge, { backgroundColor: colors.surface }]}>
                                                <Heart size={14} color={colors.accentRose} fill={colors.accentRose} />
                                            </View>
                                        ) : null}
                                    </Pressable>
                                ))}
                            </View>
                            <AppText variant="small" color={colors.inkSoft}>
                                {photos[0].likedAt
                                    ? `${firstName(displayName)} a aimé le dernier souvenir, envoyé ${timeAgo(photos[0].createdAt)}.`
                                    : `Dernier souvenir envoyé ${timeAgo(photos[0].createdAt)}, pas encore aimé.`}
                            </AppText>
                        </>
                    )}

                    <AppText variant="title" style={styles.sectionTitle}>Son dossier</AppText>
                    <View style={styles.tiles}>
                        <DossierTile
                            icon={<CalendarDays size={20} color={colors.accentAmber} />}
                            bg={colors.accentAmberSoft}
                            title="Agenda partagé"
                            detail={nextAppointment
                                ? `${nextAppointment.title} · ${new Date(nextAppointment.scheduledAt).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}`
                                : 'Aucun rendez-vous à venir'}
                            onPress={() => go('/senior/[id]/day-plan')}
                            locked={!canDaily}
                            requiredPlan="FAMILLE"
                        />
                        <DossierTile
                            icon={<ClipboardList size={20} color={colors.accentGreen} />}
                            bg={colors.accentGreenSoft}
                            title="Traitements"
                            detail={nextDose ?? (medications.length ? `${medications.length} traitement(s)` : 'Aucun traitement noté')}
                            onPress={() => go('/senior/[id]/medications')}
                            locked={!canHealth}
                            requiredPlan="FAMILLE_PLUS"
                        />
                        <DossierTile
                            icon={<FileText size={20} color={colors.accentTeal} />}
                            bg={colors.accentTealSoft}
                            title="Ordonnances"
                            detail={nextRenewal?.renewalDate
                                ? `Renouvellement le ${formatRenewal(nextRenewal.renewalDate)}`
                                : prescriptions.length ? `${prescriptions.length} document(s) au coffre` : 'Coffre vide pour l’instant'}
                            onPress={() => go('/senior/[id]/prescriptions')}
                            locked={!canHealth}
                            requiredPlan="FAMILLE_PLUS"
                        />
                        <DossierTile
                            icon={<Stethoscope size={20} color={colors.accentRose} />}
                            bg={colors.accentRoseSoft}
                            title="Médecins"
                            detail={mainDoctor ? `${mainDoctor.fullName} · ${mainDoctor.specialty}` : 'Aucun médecin noté'}
                            onPress={() => go('/senior/[id]/specialists')}
                            locked={!canHealth}
                            requiredPlan="FAMILLE_PLUS"
                        />
                        <DossierTile
                            icon={<HeartPulse size={20} color={colors.accentRose} />}
                            bg={colors.accentRoseSoft}
                            title="Fiche santé"
                            detail="Allergies, consignes, contact d’urgence"
                            onPress={() => go('/senior/[id]/health-profile')}
                            locked={!canHealth}
                            requiredPlan="FAMILLE_PLUS"
                        />
                        <DossierTile
                            icon={<Camera size={20} color={colors.accentTeal} />}
                            bg={colors.accentTealSoft}
                            title="Album photo"
                            detail={photos.length ? `${photos.length} souvenir(s) partagé(s)` : 'Envoyer le premier souvenir'}
                            onPress={() => go('/senior/[id]/photos')}
                            locked={!canDaily}
                            requiredPlan="FAMILLE"
                        />
                    </View>
                </>
            )}
        </Screen>
    );
}

function dayLabel(iso: string): string {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const same = (a: Date, b: Date) =>
        a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(date, today)) return "Aujourd'hui";
    if (same(date, yesterday)) return 'Hier';
    return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function formatRenewal(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function nextMedicationDose(medications: Medication[]): string | null {
    if (medications.length === 0) return null;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const doses = medications.flatMap((med) =>
        med.times.map((time) => {
            const [h, m] = time.split(':').map(Number);
            return { med, time, minutes: h * 60 + m };
        }),
    ).sort((a, b) => a.minutes - b.minutes);
    const next = doses.find((d) => d.minutes >= nowMinutes) ?? doses[0];
    if (!next) return null;
    const when = next.minutes >= nowMinutes ? "aujourd'hui" : 'demain';
    return `Prochaine prise : ${next.med.name} à ${next.time.replace(':', ' h ')} ${when}`;
}

function TimelineEntry({ entry, highlighted, seniorName, deleting, onDeleteCheckIn, onVoiceDeleted }: {
    readonly entry: Entry;
    readonly highlighted: boolean;
    readonly seniorName: string;
    readonly deleting: boolean;
    readonly onDeleteCheckIn: (checkIn: CheckIn) => void;
    readonly onVoiceDeleted: (id: string) => void;
}) {
    const { colors } = useAppearance();
    const time = new Date(entry.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    if (entry.kind === 'voice') {
        return (
            <Card style={styles.entryCard}>
                <View style={styles.entryHeader}>
                    <View style={[styles.entryIcon, { backgroundColor: colors.accentGreenSoft }]}>
                        <Mic size={17} color={colors.accentGreen} />
                    </View>
                    <AppText style={styles.entryTitle}>Message vocal de {firstName(seniorName)}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{time}</AppText>
                </View>
                <VoiceMessageList compact messages={[entry.data]} onMessageDeleted={onVoiceDeleted} />
            </Card>
        );
    }
    if (entry.kind === 'photo') {
        const photo = entry.data;
        return (
            <Card style={styles.entryCard}>
                <View style={styles.entryHeader}>
                    <View style={[styles.entryIcon, { backgroundColor: colors.accentRoseSoft }]}>
                        <Camera size={17} color={colors.accentRose} />
                    </View>
                    <AppText style={styles.entryTitle}>Photo de {photo.senderName}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{time}</AppText>
                </View>
                {photo.caption ? <AppText variant="small">{photo.caption}</AppText> : null}
                <AppText variant="small" color={photo.likedAt ? colors.accentRose : colors.inkSoft}>
                    {photo.likedAt ? `${firstName(seniorName)} l'a aimée` : 'Pas encore aimée'}
                </AppText>
            </Card>
        );
    }
    if (entry.kind === 'alert') {
        const alert = entry.data;
        const active = alert.status === 'ACTIVE';
        return (
            <Card style={[styles.entryCard, active && { borderColor: colors.danger, borderWidth: 1.5 }]}>
                <View style={styles.entryHeader}>
                    <View style={[styles.entryIcon, { backgroundColor: colors.dangerSoft }]}>
                        <Siren size={17} color={colors.danger} />
                    </View>
                    <AppText style={styles.entryTitle} color={active ? colors.danger : colors.ink}>
                        {active ? 'Urgence en cours' : 'Urgence clôturée'}
                    </AppText>
                    <AppText variant="small" color={colors.inkSoft}>{time}</AppText>
                </View>
                {highlighted && <AppText variant="small" style={styles.entryTitle}>Alerte ouverte depuis la notification</AppText>}
                {alert.message ? <AppText variant="small">« {alert.message} »</AppText> : null}
                <AppText variant="small" color={colors.inkSoft}>
                    {formatDateTime(entry.at)}
                    {alert.handledByName ? ` · prise en charge par ${alert.handledByName}` : ''}
                    {alert.resolvedAt ? ` · clôturée le ${formatDateTime(alert.resolvedAt)}` : ''}
                </AppText>
                <AlertLocationButton alert={alert} />
            </Card>
        );
    }
    const checkIn = entry.data;
    const ok = checkIn.status === 'OK';
    return (
        <Card style={[styles.entryCard, { backgroundColor: ok ? colors.okSoft : colors.warnSoft }]}>
            <View style={styles.entryHeader}>
                <View style={[styles.entryIcon, { backgroundColor: colors.surface }]}>
                    <Heart size={17} color={ok ? colors.ok : colors.warn} />
                </View>
                <AppText style={styles.entryTitle}>{ok ? 'Tout va bien' : 'Pas très en forme'}</AppText>
                <AppText variant="small" color={colors.inkSoft}>{time}</AppText>
            </View>
            {checkIn.note ? <AppText variant="small">« {checkIn.note} »</AppText> : null}
            <QuietDeleteButton
                label="Supprimer ce pointage"
                loading={deleting}
                onPress={() => onDeleteCheckIn(checkIn)}
            />
        </Card>
    );
}

function DossierTile({ icon, bg, title, detail, onPress, locked = false, requiredPlan = 'FAMILLE' }: {
    readonly icon: React.ReactNode;
    readonly bg: string;
    readonly title: string;
    readonly detail: string;
    readonly onPress: () => void;
    readonly locked?: boolean;
    readonly requiredPlan?: 'FAMILLE' | 'FAMILLE_PLUS';
}) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={locked ? `${title}, réservé à la formule ${planDisplayName(requiredPlan)}` : `${title}, ${detail}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.tile,
                { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.72 : 1 },
            ]}
        >
            <View style={[styles.tileIcon, { backgroundColor: bg }]}>
                {icon}
                {locked && <View style={styles.tileLock}><PlanLockBadge requiredPlan={requiredPlan} /></View>}
            </View>
            <AppText style={styles.tileTitle}>{title}</AppText>
            <AppText variant="small" color={colors.inkSoft} numberOfLines={2}>{detail}</AppText>
            <ChevronRight size={16} color={colors.inkSoft} style={styles.tileChevron} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    headerCard: { gap: spacing.md },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headerText: { flex: 1, gap: 3 },
    headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    headerAction: {
        minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, paddingHorizontal: 18, borderRadius: radius.button,
    },
    headerActionGhost: { borderWidth: 1 },
    headerActionText: { fontSize: 14, fontWeight: '600' },
    sectionTitle: { marginTop: spacing.sm },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
    seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
    seeAllText: { fontSize: 13.5, fontWeight: '600' },
    dayGroup: { gap: spacing.sm },
    dayLabel: { fontWeight: '700', textTransform: 'capitalize', marginTop: spacing.xs },
    entryCard: { gap: spacing.sm, paddingVertical: 14 },
    entryHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    entryIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    entryTitle: { flex: 1, fontSize: 15.5, fontWeight: '600' },
    photoRow: { flexDirection: 'row', gap: spacing.sm },
    photoTile: { flex: 1, borderRadius: radius.md, overflow: 'hidden', position: 'relative' },
    likedBadge: {
        position: 'absolute', right: 6, bottom: 6, width: 28, height: 28,
        borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    tile: {
        flexBasis: '47%', flexGrow: 1, minHeight: 118, gap: 6, padding: 16,
        borderWidth: 1, borderRadius: radius.card, position: 'relative',
    },
    tileIcon: { width: 44, height: 44, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    tileLock: { position: 'absolute', top: -8, right: -8 },
    tileTitle: { fontSize: 15.5, fontWeight: '600' },
    tileChevron: { position: 'absolute', top: 16, right: 12 },
});
