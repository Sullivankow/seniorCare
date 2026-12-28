import React, { useCallback, useState } from 'react';
import { Alert as NativeAlert, Pressable, StyleSheet, View } from 'react-native';
import { Href, router, useFocusEffect } from 'expo-router';
import {
    Archive, Bell, ChevronRight, CircleUserRound, Crown, Headset, HeartPulse, Images,
    LogOut, Settings2, Siren, UserPlus,
} from 'lucide-react-native';
import { AppText, Card, Screen } from '../../../src/components/ui';
import { familyApi } from '../../../src/api/endpoints';
import { SeniorSummary } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { SeniorAvatar } from '../../../src/features/family/FamilyUi';
import { StatusPill } from '../../../src/features/family/FamilyUi';
import { firstName } from '../../../src/features/family/familyStatus';
import { radius, spacing } from '../../../src/theme';
import { PremiumAccessCard } from '../../../src/components/PremiumAccessCard';
import { PlanLockBadge } from '../../../src/components/PlanLockBadge';
import { effectivePlanOf, planAtLeast, planDisplayName } from '../../../src/subscription/plans';

/** Plus : alertes, urgences passées, santé, compte. Tout reste accessible sans encombrer les onglets. */
export default function FamilyMoreTab() {
    const { colors } = useAppearance();
    const { user, signOut } = useAuth();
    const [seniors, setSeniors] = useState<SeniorSummary[]>([]);
    const canDaily = planAtLeast(user, 'FAMILLE');

    const load = useCallback(async () => {
        try { setSeniors(await familyApi.listSeniors()); } catch { /* repère seulement */ }
    }, []);
    useFocusEffect(useCallback(() => { void load(); }, [load]));
    useRealtime({
        [RealtimeEvents.ALERT_CREATED]: () => { void load(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void load(); },
        [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
    });

    const urgent = seniors.filter((s) => s.activeAlert);

    return (
        <Screen reserveTabBarSpace>
            <View style={styles.heading}>
                <AppText variant="huge">Plus</AppText>
                <AppText color={colors.inkSoft}>
                    {user ? `${user.fullName} · ` : ''}alertes, santé et réglages de votre espace famille.
                </AppText>
            </View>

            {effectivePlanOf(user) === 'ESSENTIEL' && <PremiumAccessCard />}

            {urgent.map((summary) => (
                <Pressable
                    key={summary.senior.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Urgence en cours pour ${summary.senior.fullName}, ouvrir le mode urgence`}
                    onPress={() => router.push('/alerts')}
                    style={({ pressed }) => [styles.urgentBanner, { backgroundColor: colors.danger, opacity: pressed ? 0.8 : 1 }]}
                >
                    <Siren size={22} color={colors.white} />
                    <View style={styles.urgentText}>
                        <AppText color={colors.white} style={styles.urgentTitle}>
                            Urgence pour {firstName(summary.senior.fullName)}
                        </AppText>
                        <AppText variant="small" color={colors.white}>Touchez pour ouvrir le mode urgence</AppText>
                    </View>
                    <ChevronRight size={20} color={colors.white} />
                </Pressable>
            ))}

            <Card style={styles.menuCard}>
                <MenuRow
                    icon={<Crown size={20} color={colors.accentAmber} />}
                    iconBg={colors.accentAmberSoft}
                    title="Abonnement et formules"
                    detail={effectivePlanOf(user) === 'ESSENTIEL' ? 'Découvrir les formules Izivey' : `Formule ${planDisplayName(effectivePlanOf(user))} active`}
                    onPress={() => router.push('/(family)/subscription')}
                />
                <MenuRow
                    icon={<Bell size={20} color={colors.accentAmber} />}
                    iconBg={colors.accentAmberSoft}
                    title="Alertes"
                    detail="Urgences et signaux à surveiller, gradués"
                    badge={urgent.length > 0 ? urgent.length : undefined}
                    onPress={() => router.push('/alerts')}
                />
                <MenuRow
                    icon={<Archive size={20} color={colors.accentTeal} />}
                    iconBg={colors.accentTealSoft}
                    title="Urgences passées"
                    detail="SOS clôturés et prises en charge"
                    onPress={() => router.push('/archive')}
                />
                <MenuRow
                    icon={<UserPlus size={20} color={colors.accentGreen} />}
                    iconBg={colors.accentGreenSoft}
                    title="Ajouter un proche"
                    detail="Avec le code affiché sur son écran"
                    onPress={() => router.push('/(family)/add-senior')}
                    last
                />
            </Card>

            {seniors.length > 0 && (
                <>
                    <AppText variant="title" style={styles.sectionTitle}>Santé et dossier</AppText>
                    {seniors.map((summary) => (
                        <Card key={summary.senior.id} style={styles.seniorCard}>
                            <View style={styles.seniorHeader}>
                                <SeniorAvatar
                                    seniorId={summary.senior.id}
                                    fullName={summary.senior.fullName}
                                    profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
                                    size={44}
                                />
                                <View style={styles.seniorText}>
                                    <AppText style={styles.seniorName}>{summary.senior.fullName}</AppText>
                                    <StatusPill summary={summary} />
                                </View>
                            </View>
                            <View style={styles.seniorLinks}>
                                <SeniorLink
                                    icon={<HeartPulse size={17} color={colors.accentRose} />}
                                    label="Fiche et santé"
                                    onPress={() => router.push({ pathname: '/senior/[id]', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                                />
                                <SeniorLink
                                    icon={<Images size={17} color={colors.accentTeal} />}
                                    label="Album photo"
                                    onPress={() => router.push({ pathname: '/senior/[id]/photos', params: { id: summary.senior.id, name: summary.senior.fullName } })}
                                    locked={!canDaily}
                                />
                            </View>
                        </Card>
                    ))}
                </>
            )}

            <AppText variant="title" style={styles.sectionTitle}>Mon compte</AppText>
            <Card style={styles.menuCard}>
                <MenuRow
                    icon={<Headset size={20} color={colors.accentTeal} />}
                    iconBg={colors.accentTealSoft}
                    title="Aide et contact"
                    detail="Contacter l’équipe Izivey et suivre vos demandes"
                    onPress={() => router.push('/(family)/support')}
                />
                <MenuRow
                    icon={<CircleUserRound size={20} color={colors.accentTeal} />}
                    iconBg={colors.accentTealSoft}
                    title="Mon profil"
                    detail="Nom, e-mail, téléphone, mot de passe"
                    onPress={() => router.push('/(family)/profile' as Href)}
                />
                <MenuRow
                    icon={<Settings2 size={20} color={colors.accentAmber} />}
                    iconBg={colors.accentAmberSoft}
                    title="Réglages"
                    detail="Apparence, texte, notifications, confidentialité"
                    onPress={() => router.push('/(family)/settings' as Href)}
                    last
                />
            </Card>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Se déconnecter"
                onPress={() => NativeAlert.alert(
                    'Se déconnecter ?',
                    'Vous pourrez vous reconnecter à votre espace famille à tout moment.',
                    [
                        { text: 'Annuler', style: 'cancel' },
                        { text: 'Se déconnecter', style: 'destructive', onPress: () => { void signOut(); } },
                    ],
                )}
                style={({ pressed }) => [styles.logout, { borderColor: colors.line, backgroundColor: colors.surface, opacity: pressed ? 0.72 : 1 }]}
            >
                <LogOut size={18} color={colors.inkSoft} />
                <AppText variant="small" color={colors.inkSoft} style={styles.logoutText}>Se déconnecter</AppText>
            </Pressable>
        </Screen>
    );
}

function MenuRow({ icon, iconBg, title, detail, badge, onPress, last = false }: {
    readonly icon: React.ReactNode;
    readonly iconBg: string;
    readonly title: string;
    readonly detail: string;
    readonly badge?: number;
    readonly onPress: () => void;
    readonly last?: boolean;
}) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${detail}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.menuRow,
                !last && [styles.menuRowDivided, { borderBottomColor: colors.line }],
                pressed && styles.pressed,
            ]}
        >
            <View style={[styles.menuIcon, { backgroundColor: iconBg }]}>{icon}</View>
            <View style={styles.menuText}>
                <AppText style={styles.menuTitle}>{title}</AppText>
                <AppText variant="small" color={colors.inkSoft}>{detail}</AppText>
            </View>
            {badge ? (
                <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                    <AppText variant="small" color={colors.white} style={styles.badgeText}>{badge}</AppText>
                </View>
            ) : null}
            <ChevronRight size={19} color={colors.inkSoft} />
        </Pressable>
    );
}

function SeniorLink({ icon, label, onPress, locked = false }: {
    readonly icon: React.ReactNode;
    readonly label: string;
    readonly onPress: () => void;
    readonly locked?: boolean;
}) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={locked ? `${label}, réservé aux formules payantes` : label}
            onPress={onPress}
            style={({ pressed }) => [styles.seniorLink, { borderColor: colors.line, backgroundColor: colors.bg, opacity: pressed ? 0.72 : 1 }]}
        >
            {icon}
            <AppText variant="small" style={styles.seniorLinkText}>{label}</AppText>
            {locked && <PlanLockBadge requiredPlan="FAMILLE" />}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    heading: { gap: 4 },
    sectionTitle: { marginTop: spacing.sm },
    urgentBanner: {
        minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12,
        borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 12,
    },
    urgentText: { flex: 1, gap: 1 },
    urgentTitle: { fontSize: 16, fontWeight: '700' },
    menuCard: { paddingVertical: 4, paddingHorizontal: 16, gap: 0 },
    menuRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    menuRowDivided: { borderBottomWidth: StyleSheet.hairlineWidth },
    menuIcon: { width: 44, height: 44, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    menuText: { flex: 1, gap: 1 },
    menuTitle: { fontSize: 16, fontWeight: '600' },
    badge: { minWidth: 24, height: 24, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
    badgeText: { fontSize: 12, fontWeight: '700' },
    pressed: { opacity: 0.72 },
    seniorCard: { gap: spacing.md },
    seniorHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    seniorText: { flex: 1, gap: 4 },
    seniorName: { fontSize: 16, fontWeight: '600' },
    seniorLinks: { flexDirection: 'row', gap: spacing.sm },
    seniorLink: {
        flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, borderWidth: 1, borderRadius: radius.button, paddingHorizontal: 10,
    },
    seniorLinkText: { fontSize: 13.5, fontWeight: '600' },
    logout: {
        minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, borderWidth: 1, borderRadius: radius.button,
    },
    logoutText: { fontSize: 14, fontWeight: '600' },
});
