import React, { useState } from 'react';
import { Alert as NativeAlert, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Href, router } from 'expo-router';
import { LogOut, Menu, Settings2, UserRound, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../ui';
import { useAppearance } from '../../context/AppearanceContext';
import { useAuth } from '../../context/AuthContext';
import { BetaBadge } from '../BetaBadge';

export function AccountMenu({ alignment = 'start' }: { readonly alignment?: 'start' | 'end' }) {
    const [visible, setVisible] = useState(false);
    const { colors } = useAppearance();
    const { user, signOut } = useAuth();
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const initials = user?.fullName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase() ?? 'SC';
    const isSenior = user?.role === 'SENIOR';
    const profileRoute: Href = isSenior ? '/(senior)/profile' : '/(family)/profile';
    const settingsRoute: Href = isSenior ? '/(senior)/settings' : '/(family)/settings';

    const navigateTo = (route: Href) => {
        setVisible(false);
        // Les écrans famille sont des routes empilées; les écrans senior sont des onglets masqués.
        if (isSenior) router.navigate(route);
        else router.push(route);
    };

    const confirmSignOut = () => NativeAlert.alert(
        'Se déconnecter ?',
        isSenior ? 'Vous pourrez vous reconnecter à votre espace senior à tout moment.' : 'Vous pourrez vous reconnecter à votre espace famille à tout moment.',
        [
            { text: 'Annuler', style: 'cancel' },
            {
                text: 'Se déconnecter',
                style: 'destructive',
                onPress: () => {
                    setVisible(false);
                    void signOut();
                },
            },
        ],
    );

    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir le menu ${isSenior ? 'senior' : 'famille'}`}
                onPress={() => setVisible(true)}
                style={({ pressed }) => [styles.trigger, alignment === 'start' ? styles.startInset : styles.endInset, { backgroundColor: colors.surface, borderColor: colors.line }, pressed && styles.pressed]}
            >
                <Menu size={21} color={colors.ink} strokeWidth={2} />
            </Pressable>

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <View style={styles.overlay}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Fermer le menu"
                        onPress={() => setVisible(false)}
                        style={StyleSheet.absoluteFill}
                    />
                    <View
                        accessibilityViewIsModal
                        style={[
                            styles.drawer,
                            {
                                width: Math.min(width * 0.84, 360),
                                backgroundColor: colors.surface,
                                borderColor: colors.line,
                                paddingTop: Math.max(insets.top, 16),
                                paddingBottom: Math.max(insets.bottom, 16),
                            },
                        ]}
                    >
                        <View style={styles.drawerHeader}>
                            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>{isSenior ? 'ESPACE SENIOR' : 'ESPACE FAMILLE'}</AppText>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Fermer le menu"
                                onPress={() => setVisible(false)}
                                style={({ pressed }) => [styles.closeButton, { backgroundColor: colors.bg }, pressed && styles.pressed]}
                            >
                                <X size={20} color={colors.ink} />
                            </Pressable>
                        </View>

                        <View style={styles.profile}>
                            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                                <AppText color={colors.primary} style={styles.initials}>{initials}</AppText>
                            </View>
                            <View style={styles.identity}>
                                <AppText variant="title" style={styles.name}>{user?.fullName ?? 'Mon compte'}</AppText>
                                {!!user?.email && <AppText variant="small">{user.email}</AppText>}
                                {user?.isBetaTester && <BetaBadge />}
                            </View>
                        </View>

                        <View style={[styles.separator, { backgroundColor: colors.line }]} />

                        <View style={styles.actions}>
                            <MenuItem
                                icon={<UserRound size={19} color={colors.ink} />}
                                label="Mon profil"
                                onPress={() => navigateTo(profileRoute)}
                            />
                            <MenuItem
                                icon={<Settings2 size={19} color={colors.ink} />}
                                label="Réglages"
                                onPress={() => navigateTo(settingsRoute)}
                            />
                        </View>
                        <View style={styles.logoutSection}>
                            <View style={[styles.separator, { backgroundColor: colors.line }]} />
                            <MenuItem
                                icon={<LogOut size={19} color={colors.danger} />}
                                label="Se déconnecter"
                                destructive
                                onPress={confirmSignOut}
                            />
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}

function MenuItem({ icon, label, onPress, destructive = false }: { readonly icon: React.ReactNode; readonly label: string; readonly onPress: () => void; readonly destructive?: boolean }) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [styles.menuItem, { backgroundColor: destructive ? colors.dangerSoft : colors.bg }, pressed && styles.pressed]}
        >
            {icon}
            <AppText color={destructive ? colors.danger : colors.ink} style={styles.menuLabel}>{label}</AppText>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
    startInset: { marginLeft: 4 },
    endInset: { marginRight: 4 },
    overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(12, 24, 29, 0.42)' },
    drawer: { height: '100%', flex: 1, paddingHorizontal: 20, borderRightWidth: StyleSheet.hairlineWidth },
    drawerHeader: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    eyebrow: { fontWeight: '700', letterSpacing: 0.5 },
    closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
    profile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 24 },
    avatar: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
    initials: { fontSize: 16, fontWeight: '700' },
    identity: { flex: 1, gap: 2 },
    name: { fontSize: 18, lineHeight: 23, fontWeight: '700' },
    separator: { height: StyleSheet.hairlineWidth, width: '100%', marginBottom: 16 },
    actions: { gap: 8 },
    logoutSection: { marginTop: 'auto', gap: 8 },
    menuItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 12 },
    menuLabel: { fontWeight: '600' },
    pressed: { opacity: 0.72 },
});
