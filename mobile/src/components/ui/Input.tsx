import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { font, radius } from '../../theme';
import { AppText } from './AppText';

/** Champ de saisie avec libellé visible (pas seulement un placeholder, plus lisible pour les seniors). */
export function Input({ label, rightAccessory, style, ...props }: TextInputProps & { label: string; rightAccessory?: React.ReactNode }) {
  const { colors } = useAppearance();
  const { textScale } = useAccessibility();
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="small" style={{ fontWeight: '600' }}>
        {label}
      </AppText>
      <View style={styles.inputFrame}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.inkSoft}
          style={[styles.input, rightAccessory ? styles.inputWithAccessory : undefined, { borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink, fontSize: font.body * textScale }, style]}
          autoCapitalize="none"
          {...props}
        />
        {rightAccessory && <View style={styles.rightAccessory}>{rightAccessory}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inputFrame: { position: 'relative', justifyContent: 'center' },
  input: {
    minHeight: 56,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: 16,
  },
  inputWithAccessory: { paddingRight: 64 },
  rightAccessory: {
    position: 'absolute',
    right: 0,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
