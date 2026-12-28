import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { useAppearance } from '../context/AppearanceContext';
import { planDisplayName, type SubscriptionPlan } from '../subscription/plans';

interface Props {
  readonly requiredPlan: Exclude<SubscriptionPlan, 'ESSENTIEL'>;
  /** sm : surimpression d'icône (barre d'onglets) ; md : titres et tuiles. */
  readonly size?: 'sm' | 'md';
}

/** Pastille cadenas : signale un service réservé à une formule payante. */
export function PlanLockBadge({ requiredPlan, size = 'md' }: Props) {
  const { colors } = useAppearance();
  const diameter = size === 'sm' ? 15 : 22;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Réservé à la formule ${planDisplayName(requiredPlan)}`}
      style={[
        styles.badge,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: colors.accentAmberSoft,
          borderColor: colors.accentAmber,
        },
      ]}
    >
      <Lock size={size === 'sm' ? 9 : 12} color={colors.accentAmber} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
