import React from 'react';
import { Pressable, StyleSheet, View, Vibration } from 'react-native';
import { Phone } from 'lucide-react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';
import { AppText } from '../../components/ui';

/**
 * Carte d'urgence, distincte de tout le reste de l'écran : c'est le seul élément rouge.
 * Il faut MAINTENIR ~1,5 s pour déclencher : évite les alertes par erreur
 * tout en restant utilisable par une personne qui tremble ou a du mal à viser.
 */
export function SosButton({ onTrigger, disabled }: Readonly<{ onTrigger: () => void; disabled?: boolean }>) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Urgence. Maintenez appuyé pour prévenir votre famille"
      disabled={disabled}
      delayLongPress={1500}
      onLongPress={() => {
        Vibration.vibrate(400);
        onTrigger();
      }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.5 },
      ]}
    >
      <View style={[styles.iconCircle, { backgroundColor: colors.danger }]}>
        <Phone size={28} color={colors.white} strokeWidth={2.4} />
      </View>
      <View style={styles.copy}>
        <AppText variant="title" color={colors.danger} style={styles.title}>
          URGENCE
        </AppText>
        <AppText color={colors.danger}>
          Maintenez appuyé pour prévenir votre famille
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 92,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 2 },
  title: { letterSpacing: 0.5 },
});
