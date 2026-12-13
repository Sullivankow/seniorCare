import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Clock3, Pencil, Trash2 } from 'lucide-react-native';
import { AppText, Card } from '../../components/ui';
import { Medication } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { spacing } from '../../theme';

interface Props { readonly medication: Medication; readonly onEdit: (medication: Medication) => void; readonly onDelete?: (medication: Medication) => void; }

export function MedicationCard({ medication, onEdit, onDelete }: Props) {
  const { colors } = useAppearance();
  return <Card style={styles.card}>
    <View style={styles.info}>
      <AppText variant="title">{medication.name}</AppText>
      <AppText color={colors.inkSoft}>{medication.dosage}</AppText>
      <View style={styles.times}><Clock3 size={16} color={colors.primary} /><AppText variant="small">{medication.times.join(' · ')}</AppText></View>
      {medication.instructions && <AppText variant="small" color={colors.inkSoft}>{medication.instructions}</AppText>}
    </View>
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${medication.name}`} onPress={() => onEdit(medication)} style={styles.edit}>
        <Pencil size={19} color={colors.primary} />
      </Pressable>
      {onDelete && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${medication.name}`} onPress={() => onDelete(medication)} style={styles.edit}>
          <Trash2 size={18} color={colors.inkSoft} />
        </Pressable>
      )}
    </View>
  </Card>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  info: { flex: 1, gap: spacing.xs },
  times: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { gap: 2 },
  edit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
