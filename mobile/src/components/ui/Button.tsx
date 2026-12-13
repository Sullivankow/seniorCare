import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { font, radius } from '../../theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'success' | 'warning' | 'danger' | 'ghost';

interface Props {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: Variant;
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly size?: 'regular' | 'compact';
}

/** Bouton standard, avec une variante compacte pour les formulaires denses. */
export function Button({ label, onPress, variant = 'primary', loading, disabled, size = 'regular' }: Props) {
  const { colors } = useAppearance();
  const { textScale } = useAccessibility();
  const density = useInterfaceDensity();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, fg: colors.white },
    success: { bg: colors.ok, fg: colors.white },
    warning: { bg: colors.warnSoft, fg: colors.warn, border: colors.warn },
    danger: { bg: colors.danger, fg: colors.white },
    ghost: { bg: 'transparent', fg: colors.primary, border: colors.line },
  };
  const p = palette[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => {
        let opacity = 1;
        if (disabled) opacity = 0.5;
        else if (pressed) opacity = 0.85;

        return [styles.base, density === 'family' && styles.familyBase, size === 'compact' && styles.compactBase, { backgroundColor: p.bg, borderColor: p.border ?? p.bg, opacity }];
      }}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <AppText color={p.fg} style={{ fontWeight: density === 'family' ? '600' : '700', fontSize: (size === 'compact' ? (density === 'family' ? 14 : font.small) : density === 'family' ? 15.5 : font.body) * textScale, textAlign: 'center' }}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 58,
    borderRadius: radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  familyBase: { minHeight: 52, borderWidth: 1, borderRadius: radius.button, paddingHorizontal: 18 },
  compactBase: { minHeight: 48, borderRadius: radius.button, borderWidth: 1, paddingHorizontal: 16 },
});
