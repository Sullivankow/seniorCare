import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FlaskConical } from 'lucide-react-native';
import { AppText } from './ui';
import { useAppearance } from '../context/AppearanceContext';

/** Badge compact partagé par les interfaces Senior et Famille. */
export function BetaBadge() {
  const { colors } = useAppearance();
  return (
    <View accessibilityLabel="Compte bêta" style={[styles.badge, { backgroundColor: colors.accentTealSoft }]}>
      <FlaskConical size={12} color={colors.accentTeal} />
      <AppText variant="small" color={colors.accentTeal} style={styles.label}>BÊTA</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999 },
  label: { fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.4 },
});
