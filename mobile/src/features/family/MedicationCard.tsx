import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Clock3, Pencil } from 'lucide-react-native';
import { AppText, Card } from '../../components/ui';
import { Medication } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { spacing } from '../../theme';

interface Props { readonly medication: Medication; readonly onEdit: (medication: Medication) => void; }

export function MedicationCard({ medication, onEdit }: Props) {
  const { colors } = useAppearance();
  return <Card style={styles.card}>
    <View style={styles.info}>
      <AppText variant="title">{medication.name}</AppText>
      <AppText color={colors.inkSoft}>{medication.dosage}</AppText>
      <View style={styles.times}><Clock3 size={16} color={colors.primary} /><AppText variant="small">{medication.times.join(' · ')}</AppText></View>
      {medication.instructions && <AppText variant="small" color={colors.inkSoft}>{medication.instructions}</AppText>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${medication.name}`} onPress={() => onEdit(medication)} hitSlop={12} style={styles.edit}>
      <Pencil size={20} color={colors.primary} />
    </Pressable>
  </Card>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  info: { flex: 1, gap: spacing.xs },
  times: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  edit: { padding: spacing.xs },
});
