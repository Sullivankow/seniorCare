import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { AppText } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { font, radius, spacing } from '../../theme';

interface Props {
    readonly title: string;
    readonly subtitle: string;
    readonly icon: React.ReactNode;
    readonly color: string;
    readonly onPress: () => void;
    readonly loading?: boolean;
    readonly trailing?: React.ReactNode;
    readonly accessibilityLabel?: string;
    readonly hasNotification?: boolean;
    readonly notificationCount?: number;
    readonly style?: StyleProp<ViewStyle>;
}

export function SeniorActionButton({ title, subtitle, icon, color, onPress, loading, trailing, accessibilityLabel, hasNotification, notificationCount = 0, style }: Props) {
    const { colors } = useAppearance();
    const { textScale } = useAccessibility();
    let trailingContent: React.ReactNode = null;
    if (loading) trailingContent = <ActivityIndicator color={colors.white} />;
    else if (trailing) trailingContent = trailing;
    let notificationDescription = '';
    if (notificationCount > 0) {
        const plural = notificationCount === 1 ? '' : 's';
        notificationDescription = `${notificationCount} photo${plural} non lue${plural}.`;
    } else if (hasNotification) {
        notificationDescription = 'Nouvelle photo reçue.';
    }
    const defaultAccessibilityLabel = [title, subtitle, notificationDescription]
        .filter(Boolean)
        .join('. ');

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? defaultAccessibilityLabel}
            disabled={loading}
            onPress={onPress}
            style={({ pressed }) => [styles.button, { backgroundColor: color }, style, pressed && styles.pressed]}
        >
            {hasNotification && (
                <View pointerEvents="none" style={[styles.notificationBadge, { borderColor: colors.white }]}>
                    {notificationCount > 0 && (
                        <AppText color={colors.white} style={styles.notificationCount}>
                            {notificationCount > 99 ? '99+' : notificationCount}
                        </AppText>
                    )}
                </View>
            )}
            <View style={styles.topRow}>
                <View style={styles.iconBox}>
                    {icon}
                </View>
                {trailingContent}
            </View>
            <View style={styles.copy}>
                <AppText color={colors.white} style={[styles.title, { fontSize: (font.action - 2) * textScale, lineHeight: (font.action - 2) * textScale * 1.2 }]}>{title}</AppText>
                <AppText color={colors.white} style={[styles.subtitle, { fontSize: font.small * textScale, lineHeight: font.small * textScale * 1.3 }]}>{subtitle}</AppText>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        position: 'relative',
        minHeight: 184,
        borderRadius: radius.lg,
        padding: spacing.md,
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    iconBox: {
        position: 'relative',
        width: 52,
        height: 52,
        borderRadius: radius.md,
        backgroundColor: 'rgba(0, 0, 0, 0.16)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    notificationBadge: {
        position: 'absolute',
        top: spacing.xs,
        right: spacing.xs,
        minWidth: 22,
        height: 22,
        paddingHorizontal: 5,
        borderRadius: 11,
        borderWidth: 2,
        backgroundColor: '#D92D3A',
        zIndex: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    notificationCount: { fontSize: 11, lineHeight: 13, fontWeight: '700' },
    copy: { gap: spacing.xs },
    title: { fontWeight: '700' },
    subtitle: { opacity: 0.9 },
});