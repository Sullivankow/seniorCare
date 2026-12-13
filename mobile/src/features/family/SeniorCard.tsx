import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { SeniorSummary } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { AppText, Card } from '../../components/ui';
import { SeniorAvatar, StatusPill } from './FamilyUi';
import { seniorStatus } from './familyStatus';

interface Props {
  readonly summary: SeniorSummary;
  readonly onOpen: () => void;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Carte compacte d'un proche : photo, statut en mots, détail humain.
 * La fiche complète (timeline, dossier) s'ouvre au toucher, sans boutons concurrents.
 */
export function SeniorCard({ summary, onOpen, style }: Props) {
  const { colors } = useAppearance();
  const status = seniorStatus(summary);
  return (
    <Card style={[styles.card, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir la fiche de ${summary.senior.fullName}, ${status.title}`}
        onPress={onOpen}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <SeniorAvatar
          seniorId={summary.senior.id}
          fullName={summary.senior.fullName}
          profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
          size={52}
        />
        <View style={styles.details}>
          <View style={styles.nameRow}>
            <AppText style={styles.name} numberOfLines={1}>{summary.senior.fullName}</AppText>
            <StatusPill summary={summary} />
          </View>
          <AppText variant="small" color={status.level === 'urgent' ? colors.danger : colors.inkSoft} numberOfLines={2}>
            {status.detail}
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.inkSoft} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: 'hidden' },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  pressed: { opacity: 0.72 },
  details: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
});
