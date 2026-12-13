import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Check, CircleCheck } from 'lucide-react-native';
import { AppText } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { font, radius, shadow, spacing } from '../../theme';

interface Props {
    /** État du jour dit en mots, jamais porté par la couleur seule. */
    readonly statusText: string;
    readonly doneToday: boolean;
    readonly onPress: () => void;
    readonly loading?: boolean;
}

/**
 * Carte principale « Je vais bien » : verte et rassurante dans tous les états.
 * Le rouge est réservé au SOS ; ne pas avoir encore pointé n'est pas une alerte.
 */
export function SeniorActionButton({ statusText, doneToday, onPress, loading }: Props) {
    const { colors } = useAppearance();
    const { textScale } = useAccessibility();
    const buttonLabel = doneToday ? 'Envoyer un nouveau signe' : 'Envoyer à ma famille';

    return (
        <View style={[styles.card, { backgroundColor: colors.checkIn }]}>
            <View style={styles.heading}>
                <View style={styles.iconBox}>
                    <CircleCheck size={30} color={colors.white} strokeWidth={2.2} />
                </View>
                <View style={styles.copy}>
                    <AppText
                        color={colors.white}
                        style={[styles.title, { fontSize: font.action * textScale, lineHeight: font.action * textScale * 1.2 }]}
                    >
                        Je vais bien
                    </AppText>
                    <AppText color={colors.white} style={styles.subtitle}>
                        Prévenez vos proches en un toucher.
                    </AppText>
                </View>
            </View>
            <AppText color={colors.white} variant="small" style={styles.status}>
                {statusText}
            </AppText>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Je vais bien. ${buttonLabel}. ${statusText}`}
                disabled={loading}
                onPress={onPress}
                style={({ pressed }) => [
                    styles.sendButton,
                    { backgroundColor: colors.white },
                    pressed && styles.pressed,
                    loading && styles.disabled,
                ]}
            >
                {loading ? (
                    <ActivityIndicator color={colors.checkInDeep} />
                ) : (
                    <>
                        <Check size={24} color={colors.checkInDeep} strokeWidth={2.8} />
                        <AppText color={colors.checkInDeep} style={styles.sendLabel}>
                            {buttonLabel}
                        </AppText>
                    </>
                )}
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: radius.card,
        padding: 22,
        gap: spacing.md,
        ...shadow.raised,
    },
    heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    iconBox: {
        width: 56,
        height: 56,
        borderRadius: radius.icon,
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    copy: { flex: 1, gap: 2 },
    title: { fontWeight: '800' },
    subtitle: { opacity: 0.92 },
    status: { opacity: 0.92, fontWeight: '600' },
    sendButton: {
        minHeight: 58,
        borderRadius: radius.button,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
    },
    sendLabel: { fontWeight: '800' },
    pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
    disabled: { opacity: 0.7 },
});
