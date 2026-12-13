import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';
import { AppText, Card } from '../../components/ui';

type SettingsIcon = React.ComponentType<{ size?: number; color?: string }>;

export interface SettingsNavigationItem {
    readonly title: string;
    readonly subtitle: string;
    readonly Icon: SettingsIcon;
    readonly onPress: () => void;
}

export function SettingsNavigationSection({ title, items }: {
    readonly title: string;
    readonly items: readonly SettingsNavigationItem[];
}) {
    const { colors } = useAppearance();

    return (
        <View style={styles.section}>
            <AppText variant="small" color={colors.inkSoft} style={styles.sectionTitle}>{title}</AppText>
            <Card style={styles.card}>
                {items.map(({ title: itemTitle, subtitle, Icon, onPress }, index) => (
                    <Pressable
                        key={itemTitle}
                        accessibilityRole="button"
                        accessibilityLabel={`${itemTitle}, ${subtitle}`}
                        onPress={onPress}
                        style={({ pressed }) => [
                            styles.row,
                            index > 0 && [styles.dividedRow, { borderTopColor: colors.line }],
                            pressed && styles.pressed,
                        ]}
                    >
                        <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                            <Icon size={22} color={colors.primary} />
                        </View>
                        <View style={styles.copy}>
                            <AppText style={styles.itemTitle}>{itemTitle}</AppText>
                            <AppText variant="small" color={colors.inkSoft}>{subtitle}</AppText>
                        </View>
                        <ChevronRight size={20} color={colors.inkSoft} />
                    </Pressable>
                ))}
            </Card>
        </View>
    );
}

const styles = StyleSheet.create({
    section: { gap: spacing.sm },
    sectionTitle: { fontWeight: '700', letterSpacing: 0.8 },
    card: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
    row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    iconBox: { width: 48, height: 48, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    copy: { flex: 1, gap: spacing.xs },
    itemTitle: { flex: 1, fontWeight: '600' },
    dividedRow: { borderTopWidth: 1, paddingTop: spacing.sm, marginTop: spacing.xs },
    pressed: { opacity: 0.7 },
});