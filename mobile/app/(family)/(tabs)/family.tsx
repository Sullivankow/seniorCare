import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, Share, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Heart, Phone } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Screen } from '../../../src/components/ui';
import { familyApi, familyPhotosApi, voiceMessagesApi } from '../../../src/api/endpoints';
import { CircleMember, FamilyPhoto, SeniorSummary, VoiceMessage } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';
import { PremiumAccessCard } from '../../../src/components/PremiumAccessCard';
import { PlanLockBadge } from '../../../src/components/PlanLockBadge';
import { planAtLeast } from '../../../src/subscription/plans';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { EmptyCard, ErrorCard, FormSheet, LoadingCard, SeniorChips } from '../../../src/features/family/FamilyUi';
import { VoiceMessageList } from '../../../src/features/family/VoiceMessageList';
import { FamilyPhotoComposer } from '../../../src/features/photos/FamilyPhotoComposer';
import { PhotoImage } from '../../../src/features/photos/PhotoImage';
import { firstName, seniorStatus } from '../../../src/features/family/familyStatus';
import { radius, spacing } from '../../../src/theme';
import { timeAgo } from '../../../src/utils/time';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { toTelUrl } from '../../../src/utils/phone';
import { Linking } from 'react-native';

/** Famille : mur de souvenirs, messages vocaux et cercle autour du proche. */
export default function FamilyTab() {
    const { colors } = useAppearance();
    const { user } = useAuth();
    // Photos et vocaux exigent une formule payante ; le cercle reste gratuit.
    const canDaily = planAtLeast(user, 'FAMILLE');
    const [seniors, setSeniors] = useState<SeniorSummary[] | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [photos, setPhotos] = useState<FamilyPhoto[]>([]);
    const [voices, setVoices] = useState<VoiceMessage[]>([]);
    const [members, setMembers] = useState<CircleMember[]>([]);
    const [composerOpen, setComposerOpen] = useState(false);
    const [invitationOpen, setInvitationOpen] = useState(false);
    const [invitation, setInvitation] = useState<{ inviteCode: string; inviteCodeExpiresAt: string } | null>(null);
    const [invitationLoading, setInvitationLoading] = useState(false);
    const [invitationError, setInvitationError] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const selected = seniors?.find((s) => s.senior.id === selectedId) ?? seniors?.[0] ?? null;

    const loadSeniors = useCallback(async () => {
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

    const loadDetails = useCallback(async (seniorId: string) => {
        try {
            const [loadedPhotos, loadedVoices, loadedMembers] = await Promise.all([
                canDaily ? familyPhotosApi.listForFamily(seniorId) : Promise.resolve([] as FamilyPhoto[]),
                canDaily ? voiceMessagesApi.listForFamily(seniorId) : Promise.resolve([] as VoiceMessage[]),
                familyApi.circleMembers(seniorId),
            ]);
            setPhotos(loadedPhotos);
            setVoices(loadedVoices);
            setMembers(loadedMembers);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        }
    }, [canDaily]);

    useFocusEffect(useCallback(() => { void loadSeniors(); }, [loadSeniors]));
    React.useEffect(() => {
        if (selected) void loadDetails(selected.senior.id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selected?.senior.id]);

    useRealtime({
        [RealtimeEvents.PHOTO_CREATED]: () => { if (selected) void loadDetails(selected.senior.id); },
        [RealtimeEvents.PHOTO_REACTION_UPDATED]: () => { if (selected) void loadDetails(selected.senior.id); },
        [RealtimeEvents.PHOTO_DELETED]: () => { if (selected) void loadDetails(selected.senior.id); },
        [RealtimeEvents.VOICE_MESSAGE_CREATED]: () => { if (selected) void loadDetails(selected.senior.id); },
        [RealtimeEvents.VOICE_MESSAGE_DELETED]: () => { if (selected) void loadDetails(selected.senior.id); },
    });

    const lastPhoto = photos[0];
    const daysSincePhoto = lastPhoto
        ? Math.floor((Date.now() - new Date(lastPhoto.createdAt).getTime()) / 86_400_000)
        : null;

    const openInvitation = async () => {
        if (!selected) return;
        setInvitationOpen(true);
        setInvitationLoading(true);
        setInvitationError(null);
        try {
            setInvitation(await familyApi.circleInvitation(selected.senior.id));
        } catch (invitationRequestError: unknown) {
            setInvitationError(getErrorMessage(invitationRequestError));
        } finally {
            setInvitationLoading(false);
        }
    };

    const shareInvitation = async () => {
        if (!selected || !invitation) return;
        try {
            await Share.share({
                title: `Rejoindre le cercle de ${firstName(selected.senior.fullName)}`,
                message: `Rejoignez le cercle familial de ${selected.senior.fullName} sur Izivey.\n\n1. Créez un compte en choisissant « Je suis un proche ».\n2. Dans Plus, choisissez « Ajouter un proche » et saisissez ce code : ${invitation.inviteCode}\n\nCe code expire le ${new Date(invitation.inviteCodeExpiresAt).toLocaleDateString('fr-FR')}. Il donne accès aux informations partagées avec le cercle familial. Partagez-le uniquement avec une personne de confiance.`,
            });
        } catch (shareError: unknown) {
            setInvitationError(getErrorMessage(shareError));
        }
    };

    return (
        <Screen
            reserveTabBarSpace
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={async () => {
                        setRefreshing(true);
                        await loadSeniors();
                        if (selected) await loadDetails(selected.senior.id);
                        setRefreshing(false);
                    }}
                />
            }
        >
            <View style={styles.heading}>
                <AppText variant="huge">Famille</AppText>
                <AppText color={colors.inkSoft}>
                    {selected
                        ? `Les souvenirs partagés avec ${firstName(selected.senior.fullName)}, et qui veille avec vous.`
                        : 'Les souvenirs partagés et le cercle familial.'}
                </AppText>
            </View>

            {seniors === null && !error && <LoadingCard label="Je récupère vos proches…" />}
            {error && <ErrorCard message={error} onRetry={() => { void loadSeniors(); }} />}
            {!canDaily && <PremiumAccessCard />}
            {seniors?.length === 0 && (
                <EmptyCard
                    title="Aucun proche suivi"
                    detail="Ajoutez un proche pour partager photos et petits mots avec lui."
                    actionLabel="Ajouter un proche"
                    onAction={() => router.push('/add-senior')}
                />
            )}

            {selected && (
                <>
                    <SeniorChips summaries={seniors ?? []} selectedId={selected.senior.id} onSelect={setSelectedId} />

                    {daysSincePhoto !== null && daysSincePhoto >= 5 && (
                        <Card style={[styles.reminder, { backgroundColor: colors.warnSoft }]}>
                            <Heart size={20} color={colors.warn} />
                            <AppText variant="small" color={colors.ink} style={styles.reminderText}>
                                {daysSincePhoto} jours sans photo pour {firstName(selected.senior.fullName)}. Un petit souvenir lui ferait sûrement plaisir.
                            </AppText>
                        </Card>
                    )}

                    {canDaily && (
                        <Button
                            label={`Envoyer une photo à ${firstName(selected.senior.fullName)}`}
                            onPress={() => setComposerOpen(true)}
                        />
                    )}

                    <View style={styles.lockedHeader}>
                        <AppText variant="title">Souvenirs récents</AppText>
                        {!canDaily && <PlanLockBadge requiredPlan="FAMILLE" />}
                    </View>
                    {photos.length === 0 ? (
                        <EmptyCard
                            title="Pas encore de souvenir"
                            detail={canDaily
                                ? `Envoyez la première photo à ${firstName(selected.senior.fullName)}, elle apparaîtra sur son écran.`
                                : `Passez à une formule Famille pour envoyer des photos à ${firstName(selected.senior.fullName)}.`}
                        />
                    ) : photos.slice(0, 5).map((photo) => (
                        <Card key={photo.id} style={styles.photoCard}>
                            <View style={styles.photoWrap}>
                                <PhotoImage photoId={photo.id} label={photo.caption || 'Photo de famille'} height={240} />
                            </View>
                            <View style={styles.photoDetails}>
                                {photo.caption ? <AppText>{photo.caption}</AppText> : null}
                                <AppText variant="small" color={colors.inkSoft}>
                                    Envoyée par {photo.senderName} · {timeAgo(photo.createdAt)}
                                    {photo.likedAt ? ` · ${firstName(selected.senior.fullName)} l'a aimée` : ' · pas encore aimée'}
                                </AppText>
                            </View>
                        </Card>
                    ))}
                    {photos.length > 0 && (
                        <Button
                            label="Tout l'album"
                            variant="ghost"
                            onPress={() => router.push({ pathname: '/senior/[id]/photos', params: { id: selected.senior.id, name: selected.senior.fullName } })}
                        />
                    )}

                    <View style={styles.lockedHeader}>
                        <AppText variant="title">Ses messages vocaux</AppText>
                        {!canDaily && <PlanLockBadge requiredPlan="FAMILLE" />}
                    </View>
                    <Card>
                        {voices.length === 0 ? (
                            <AppText variant="small" color={colors.inkSoft}>
                                {canDaily
                                    ? `Aucun message vocal pour le moment. Ils apparaîtront ici dès que ${firstName(selected.senior.fullName)} en enverra un.`
                                    : `Passez à une formule Famille pour écouter les messages vocaux de ${firstName(selected.senior.fullName)}.`}
                            </AppText>
                        ) : (
                            <VoiceMessageList
                                compact
                                messages={voices.slice(0, 5)}
                                onMessageDeleted={(id) => setVoices((current) => current.filter((v) => v.id !== id))}
                            />
                        )}
                    </Card>

                    <AppText variant="title" style={styles.sectionTitle}>Le cercle de {firstName(selected.senior.fullName)}</AppText>
                    <Card style={styles.circleCard}>
                        {members.length === 0 ? (
                            <AppText variant="small" color={colors.inkSoft}>Vous êtes le seul proche relié pour l'instant.</AppText>
                        ) : members.map((member) => (
                            <View key={member.id} style={styles.memberRow}>
                                <View style={[styles.memberAvatar, { backgroundColor: colors.primarySoft }]}>
                                    <AppText color={colors.primary} style={styles.memberInitials}>
                                        {member.fullName.trim().split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toLocaleUpperCase('fr-FR')}
                                    </AppText>
                                </View>
                                <View style={styles.memberText}>
                                    <AppText style={styles.memberName}>{member.fullName}{member.isMe ? ' (vous)' : ''}</AppText>
                                    <AppText variant="small" color={colors.inkSoft}>Proche relié · voit les nouvelles et les alertes</AppText>
                                </View>
                                {member.phone && !member.isMe ? (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={`Appeler ${member.fullName}`}
                                        onPress={() => {
                                            const url = toTelUrl(member.phone);
                                            if (url) void Linking.openURL(url).catch(() => undefined);
                                        }}
                                        style={({ pressed }) => [styles.memberCall, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.72 : 1 }]}
                                    >
                                        <Phone size={18} color={colors.primary} />
                                    </Pressable>
                                ) : null}
                            </View>
                        ))}
                        <AppText variant="small" color={colors.inkSoft}>
                            Ce que la famille peut voir : pointages, alertes, agenda partagé, photos et vocaux.
                            La position n'est partagée qu'au moment d'un SOS.
                        </AppText>
                        <Button label="Inviter un autre aidant" variant="ghost" onPress={() => void openInvitation()} />
                    </Card>

                    <FormSheet visible={invitationOpen} title="Inviter un aidant" onClose={() => setInvitationOpen(false)}>
                        <AppText color={colors.inkSoft}>
                            Partagez le code avec une personne de confiance. Elle devra créer son propre compte et saisir le code dans « Plus → Ajouter un proche ».
                        </AppText>
                        {invitationLoading ? <AppText color={colors.inkSoft}>Préparation du code…</AppText> : null}
                        {invitation ? (
                            <Card style={styles.invitationCard}>
                                <AppText variant="small" color={colors.inkSoft}>Code d’invitation</AppText>
                                <AppText variant="huge" center style={styles.invitationCode}>{invitation.inviteCode}</AppText>
                                <AppText variant="small" color={colors.inkSoft} center>
                                    Valable jusqu’au {new Date(invitation.inviteCodeExpiresAt).toLocaleDateString('fr-FR')}.
                                </AppText>
                                <Button label="Partager le code" onPress={() => void shareInvitation()} />
                            </Card>
                        ) : null}
                        <ErrorText message={invitationError} />
                        <AppText variant="small" color={colors.inkSoft}>
                            Le senior peut retirer l’accès d’un proche à tout moment depuis son répertoire.
                        </AppText>
                    </FormSheet>

                    <FormSheet visible={composerOpen} title="Envoyer un souvenir" onClose={() => setComposerOpen(false)}>
                        <FamilyPhotoComposer
                            seniorId={selected.senior.id}
                            onUploaded={async () => {
                                setComposerOpen(false);
                                await loadDetails(selected.senior.id);
                            }}
                        />
                    </FormSheet>
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    heading: { gap: 4 },
    sectionTitle: { marginTop: spacing.sm },
    lockedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm },
    reminder: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    reminderText: { flex: 1 },
    photoCard: { padding: 0, overflow: 'hidden', gap: 0 },
    photoWrap: { overflow: 'hidden' },
    photoDetails: { gap: 4, padding: 16 },
    circleCard: { gap: spacing.md },
    invitationCard: { gap: spacing.sm, alignItems: 'stretch' },
    invitationCode: { letterSpacing: 5, fontVariant: ['tabular-nums'] },
    memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
    memberAvatar: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    memberInitials: { fontSize: 15, fontWeight: '700' },
    memberText: { flex: 1, gap: 1 },
    memberName: { fontSize: 16, fontWeight: '600' },
    memberCall: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
