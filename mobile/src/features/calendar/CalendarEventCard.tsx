import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, Check, Circle, HandHeart, MapPin, Pencil, Trash2, UserRound, UsersRound } from 'lucide-react-native';
import { AppText, Card } from '../../components/ui';
import { DailyItem } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';
import { formatDateTime } from '../../utils/time';

interface Props {
  readonly item: DailyItem;
  readonly canManage: boolean;
  readonly onToggle: (item: DailyItem) => void;
  readonly onEdit: (item: DailyItem) => void;
  /** Suppression visible (le swipe reste un raccourci, jamais le seul chemin). */
  readonly onDelete?: (item: DailyItem) => void;
  /** « Je m'en occupe » côté famille : renseigne l'accompagnant. */
  readonly onTakeCharge?: (item: DailyItem) => void;
  readonly currentUserName?: string;
}

export function CalendarEventCard({ item, canManage, onToggle, onEdit, onDelete, onTakeCharge, currentUserName }: Props) {
  const { colors } = useAppearance();
  const isTask = item.type === 'TASK';
  const endTime = item.endsAt ? new Date(item.endsAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.colorBar, { backgroundColor: isTask ? colors.ok : colors.primary }]} />
        {isTask ? (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: item.completed }} accessibilityLabel={`${item.completed ? 'Marquer comme à faire' : 'Marquer comme terminée'} : ${item.title}`} onPress={() => onToggle(item)} style={styles.leadingAction}>
            {item.completed ? <Check size={25} color={colors.ok} /> : <Circle size={25} color={colors.primary} />}
          </Pressable>
        ) : <CalendarDays size={24} color={colors.primary} />}
        <View style={styles.details}>
          <AppText style={[styles.title, item.completed && styles.completed]}>{item.title}</AppText>
          <AppText variant="small" color={colors.inkSoft}>{formatDateTime(item.scheduledAt)}{endTime ? ` – ${endTime}` : ''}</AppText>
          <View style={[styles.statePill, { backgroundColor: isTask ? (item.completed ? colors.okSoft : colors.warnSoft) : colors.primarySoft }]}>
            <AppText variant="small" color={isTask ? (item.completed ? colors.ok : colors.warn) : colors.primary} style={styles.stateText}>
              {isTask ? (item.completed ? 'Fait' : 'À faire') : 'Rendez-vous'}
            </AppText>
          </View>
          {item.location ? <Metadata icon={<MapPin size={17} color={colors.primary} />} text={item.location} /> : null}
          {item.specialistName ? <Metadata icon={<UserRound size={17} color={colors.primary} />} text={item.specialistName} /> : null}
          {item.companionName ? <Metadata icon={<UsersRound size={17} color={colors.primary} />} text={item.companionName === currentUserName ? "Vous vous en occupez" : `${item.companionName} s'en occupe`} /> : null}
          {item.description ? <AppText variant="small">{item.description}</AppText> : null}
        </View>
        {canManage && <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${item.title}`} onPress={() => onEdit(item)} style={styles.actionButton}><Pencil size={19} color={colors.primary} /></Pressable>
          {onDelete && <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${item.title}`} onPress={() => onDelete(item)} style={styles.actionButton}><Trash2 size={18} color={colors.inkSoft} /></Pressable>}
        </View>}
      </View>
      {onTakeCharge && item.companionName !== currentUserName && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Je m'en occupe : ${item.title}`}
          onPress={() => onTakeCharge(item)}
          style={({ pressed }) => [styles.takeCharge, { borderColor: colors.line, backgroundColor: colors.bg, opacity: pressed ? 0.72 : 1 }]}
        >
          <HandHeart size={17} color={colors.primary} />
          <AppText variant="small" color={colors.primary} style={styles.takeChargeText}>Je m'en occupe</AppText>
        </Pressable>
      )}
    </Card>
  );
}

function Metadata({ icon, text }: { icon: React.ReactNode; text: string }) {
  const { colors } = useAppearance();
  return <View style={styles.metadata}><View>{icon}</View><AppText variant="small" color={colors.inkSoft} style={styles.metadataText}>{text}</AppText></View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  colorBar: { width: 5, alignSelf: 'stretch', borderRadius: radius.pill },
  leadingAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  details: { flex: 1, gap: spacing.xs },
  title: { fontWeight: '700' },
  completed: { textDecorationLine: 'line-through' },
  metadata: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metadataText: { flex: 1 },
  actions: { flexDirection: 'row', gap: 2 },
  actionButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  statePill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  stateText: { fontWeight: '600', fontSize: 12.5 },
  takeCharge: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderRadius: radius.button },
  takeChargeText: { fontSize: 13.5, fontWeight: '600' },
});
