import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { font, radius } from '../../theme';
import { AppText } from './AppText';

/** Champ de saisie avec libellé visible (pas seulement un placeholder, plus lisible pour les seniors). */
export function Input({ label, rightAccessory, style, ...props }: TextInputProps & { label: string; rightAccessory?: React.ReactNode }) {
  const { colors } = useAppearance();
  const { textScale } = useAccessibility();
  const density = useInterfaceDensity();
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="small" style={{ fontWeight: '600' }}>
        {label}
      </AppText>
      <View style={styles.inputFrame}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.inkSoft}
          style={[styles.input, density === 'family' && styles.familyInput, rightAccessory ? styles.inputWithAccessory : undefined, density === 'family' && Boolean(rightAccessory) && styles.familyInputWithAccessory, { borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink, fontSize: (density === 'family' ? 16 : font.body) * textScale }, style]}
          autoCapitalize="none"
          {...props}
        />
        {rightAccessory && <View style={[styles.rightAccessory, density === 'family' && styles.familyRightAccessory]}>{rightAccessory}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inputFrame: { position: 'relative', justifyContent: 'center' },
  input: {
    minHeight: 58,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: 16,
  },
  inputWithAccessory: { paddingRight: 64 },
  familyInput: { minHeight: 52, borderWidth: 1, borderRadius: radius.button, paddingHorizontal: 16 },
  familyInputWithAccessory: { paddingRight: 60 },
  rightAccessory: {
    position: 'absolute',
    right: 0,
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  familyRightAccessory: { width: 52, height: 52 },
});
