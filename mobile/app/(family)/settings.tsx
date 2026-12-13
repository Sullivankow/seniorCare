import React from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { FileText, Info, Scale, ShieldCheck } from 'lucide-react-native';
import { AppText, Card, ErrorText, Screen } from '../../src/components/ui';
import { useAccessibility, TextSize } from '../../src/context/AccessibilityContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import {
    usePushNotifications,
} from '../../src/hooks/usePushNotifications';
import { SettingsNavigationSection } from '../../src/features/settings/SettingsNavigationSection';

const securityPages = [
    {
        title: 'Appareils connectés',
        subtitle: 'Cet appareil et votre session',
        Icon: ShieldCheck,
        href: '/settings-pages/security',
    },
] as const;

const informationPages = [
    { title: 'À propos', subtitle: 'Version et application', Icon: Info, href: '/settings-pages/about' },
    { title: 'Confidentialité', subtitle: 'Données et vie privée', Icon: ShieldCheck, href: '/settings-pages/privacy' },
    { title: 'Mentions légales', subtitle: 'Éditeur et hébergement', Icon: Scale, href: '/settings-pages/legal' },
    { title: "Conditions d'utilisation", subtitle: 'Règles du service', Icon: FileText, href: '/settings-pages/terms' },
    { title: 'Conditions de vente', subtitle: 'Offres et modalités de vente', Icon: FileText, href: '/settings-pages/sales' },
] as const;

const textSizeOptions: { value: TextSize; label: string }[] = [
    { value: 'standard', label: 'Standard' },
    { value: 'large', label: 'Grand' },
    { value: 'extraLarge', label: 'Très grand' },
];

export default function FamilySettingsScreen() {
    const { mode, setMode, colors } = useAppearance();
    const { textSize, setTextSize } = useAccessibility();
    const pushNotifications = usePushNotifications('Autorisez les notifications pour recevoir les nouvelles photos et alertes d’urgence.');

    return (
        <Screen>
            <Card style={styles.card}>
                <AppText variant="title">Apparence</AppText>
                <View style={styles.settingRow}>
                    <AppText style={styles.settingLabel}>Mode sombre</AppText>
                    <Switch
                        accessibilityLabel="Activer le mode sombre"
                        value={mode === 'dark'}
                        onValueChange={(enabled) => setMode(enabled ? 'dark' : 'light')}
                        trackColor={{ false: colors.line, true: colors.primary }}
                        thumbColor={colors.surface}
                    />
                </View>
            </Card>

            <Card style={styles.card}>
                <AppText variant="title">Accessibilité</AppText>
                <AppText variant="small" color={colors.inkSoft}>Taille du texte dans toute l’application</AppText>
                <View style={styles.textSizeOptions}>
                    {textSizeOptions.map(({ value, label }) => {
                        const selected = textSize === value;
                        return (
                            <Pressable
                                key={value}
                                accessibilityRole="radio"
                                accessibilityLabel={`Taille du texte : ${label}`}
                                accessibilityState={{ checked: selected }}
                                onPress={() => setTextSize(value)}
                                style={({ pressed }) => [
                                    styles.textSizeOption,
                                    { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.line },
                                    pressed && styles.pressed,
                                ]}
                            >
                                <AppText variant="small" color={selected ? colors.white : colors.ink} center>{label}</AppText>
                            </Pressable>
                        );
                    })}
                </View>
            </Card>

            {Platform.OS !== 'web' && (
                <Card style={styles.card}>
                    <AppText variant="title">Notifications</AppText>
                    <View style={styles.settingRow}>
                        <View style={styles.notificationCopy}>
                            <AppText style={styles.settingLabel}>Alertes et nouvelles photos</AppText>
                            <AppText variant="small" color={colors.inkSoft}>{pushNotifications.permissionLabel}</AppText>
                        </View>
                        <Switch
                            accessibilityLabel="Recevoir les alertes et nouvelles photos"
                            value={pushNotifications.enabled && pushNotifications.permission === 'granted'}
                            onValueChange={(enabled) => void pushNotifications.changeEnabled(enabled)}
                            disabled={pushNotifications.loading || pushNotifications.permission === 'loading' || pushNotifications.permission === 'unsupported' || !pushNotifications.hasUser}
                            trackColor={{ false: colors.line, true: colors.primary }}
                            thumbColor={colors.surface}
                        />
                    </View>
                    <ErrorText message={pushNotifications.error} />
                </Card>
            )}

            <SettingsNavigationSection
                title="Sécurité"
                items={securityPages.map(({ title, subtitle, Icon, href }) => ({
                    title,
                    subtitle,
                    Icon,
                    onPress: () => router.push(href),
                }))}
            />
            <SettingsNavigationSection
                title="Informations"
                items={informationPages.map(({ title, subtitle, Icon, href }) => ({
                    title,
                    subtitle,
                    Icon,
                    onPress: () => router.push(href),
                }))}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    card: { gap: 16 },
    settingRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
    settingLabel: { flex: 1 },
    notificationCopy: { flex: 1, gap: 4 },
    textSizeOptions: { flexDirection: 'row', gap: 8 },
    textSizeOption: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 4 },
    pressed: { opacity: 0.75 },
});
