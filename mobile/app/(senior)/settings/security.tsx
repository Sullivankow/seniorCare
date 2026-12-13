import React from 'react';
import Constants from 'expo-constants';
import { Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Smartphone } from 'lucide-react-native';
import { AppText, Button, Card, Screen } from '../../../src/components/ui';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { radius, spacing } from '../../../src/theme';

/**
 * Page minimale des appareils : elle décrit uniquement la session locale.
 * Aucun registre distant n'est inventé ici; cela évite d'afficher des appareils
 * que le backend ne peut pas réellement suivre pour le moment.
 */
function platformLabel() {
    if (Platform.OS === 'android') return 'Android';
    if (Platform.OS === 'ios') return 'iOS';
    if (Platform.OS === 'web') return 'Navigateur web';
    return 'Appareil';
}

export default function SecuritySettingsScreen() {
    const { colors } = useAppearance();
    const appVersion = Constants.expoConfig?.version ?? 'Version inconnue';

    return (
        <Screen reserveTabBarSpace>
            <Button label="Retour aux paramètres" variant="ghost" onPress={() => router.back()} />
            <AppText variant="huge">Sécurité</AppText>

            <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>
                APPAREILS CONNECTÉS
            </AppText>

            <Card tone="ok">
                <View style={styles.deviceRow}>
                    <View style={[styles.deviceIcon, { backgroundColor: colors.surface }]}>
                        <Smartphone size={28} color={colors.ok} />
                    </View>
                    <View style={styles.deviceDetails}>
                        <AppText style={styles.deviceTitle}>Cet appareil</AppText>
                        <AppText variant="small" color={colors.inkSoft}>Session active</AppText>
                    </View>
                </View>

                <View style={[styles.details, { borderTopColor: colors.line }]}>
                    <View style={styles.detailRow}>
                        <AppText variant="small" color={colors.inkSoft}>Système</AppText>
                        <AppText variant="small" style={styles.detailValue}>{platformLabel()}</AppText>
                    </View>
                    <View style={styles.detailRow}>
                        <AppText variant="small" color={colors.inkSoft}>Version</AppText>
                        <AppText variant="small" style={styles.detailValue}>{appVersion}</AppText>
                    </View>
                </View>
            </Card>

            <Card>
                <AppText>Votre session est conservée sur cet appareil via le stockage sécurisé.</AppText>
            </Card>
        </Screen>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { fontWeight: '700', letterSpacing: 0.8 },
    deviceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    deviceIcon: { width: 56, height: 56, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    deviceDetails: { flex: 1, gap: spacing.xs },
    deviceTitle: { fontWeight: '700' },
    details: { borderTopWidth: 1, paddingTop: spacing.md, gap: spacing.sm },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
    detailValue: { fontWeight: '600', textAlign: 'right' },
});
