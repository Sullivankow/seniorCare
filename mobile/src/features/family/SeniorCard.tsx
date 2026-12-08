import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { CalendarDays, ClipboardList, FileText, History, Stethoscope, UserRound } from 'lucide-react-native';
import { SeniorSummary } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { timeAgo } from '../../utils/time';
import { AppText, Button, Card } from '../../components/ui';
import { AlertLocationButton } from './AlertLocationButton';
import { TodaySummary } from './TodaySummary';

interface Props {
  readonly summary: SeniorSummary;
  readonly onOpen: () => void;
  readonly onResolveAlert: (alertId: string) => void;
  readonly onManageDay: () => void;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Carte d'un proche sur le tableau de bord.
 * Priorité d'affichage : urgence > pas bien > rien reçu aujourd'hui > tout va bien.
 */
export function SeniorCard({ summary, onOpen, onResolveAlert, onManageDay, style }: Props) {
  const { colors } = useAppearance();
  const { senior, lastCheckIn, activeAlert, checkedInToday } = summary;

  let tone: 'ok' | 'warn' | 'danger' = 'ok';
  let title = 'Tout va bien';
  let detail = lastCheckIn ? `Dernier message ${timeAgo(lastCheckIn.createdAt)}` : '';

  if (activeAlert) {
    tone = 'danger';
    title = 'URGENCE';
    const message = activeAlert.message ? ` : ${activeAlert.message}` : '';
    detail = `Alerte déclenchée ${timeAgo(activeAlert.createdAt)}${message}`;
  } else if (lastCheckIn?.status === 'NOT_GREAT' && checkedInToday) {
    tone = 'warn';
    title = 'Pas très en forme';
    const note = lastCheckIn.note ? ` : ${lastCheckIn.note}` : '';
    detail = `Signalé ${timeAgo(lastCheckIn.createdAt)}${note}`;
  } else if (!checkedInToday) {
    tone = 'warn';
    title = "Pas encore de nouvelles aujourd'hui";
    detail = lastCheckIn ? `Dernier message ${timeAgo(lastCheckIn.createdAt)}` : "Aucun message pour l'instant";
  }

  let accent = colors.ok;
  if (tone === 'danger') {
    accent = colors.danger;
  } else if (tone === 'warn') {
    accent = colors.warn;
  }

  return (
    <Card tone={tone} style={style}>
      <AppText variant="small">{senior.fullName}</AppText>
      <AppText variant="title" color={accent}>
        {title}
      </AppText>
      <AppText variant="small">{detail}</AppText>
      <TodaySummary
        lastCheckIn={lastCheckIn}
        activeAlert={activeAlert}
        tasks={summary.tasksToday}
        appointments={summary.upcomingAppointments}
        onManage={onManageDay}
      />
      {activeAlert && <AlertLocationButton alert={activeAlert} />}
      {activeAlert && <Button variant="danger" label="Marquer comme traitée" onPress={() => onResolveAlert(activeAlert.id)} />}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voir l'historique"
          onPress={onOpen}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <History size={20} color={colors.primary} />
          <AppText variant="small" center>Historique</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ordonnances, bientôt disponible"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.action, styles.comingSoon, { backgroundColor: colors.bg, borderColor: colors.line }]}
        >
          <FileText size={20} color={colors.inkSoft} />
          <AppText variant="small" color={colors.inkSoft} center>Ordonnances</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Soins, bientôt disponible"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.action, styles.comingSoon, { backgroundColor: colors.bg, borderColor: colors.line }]}
        >
          <ClipboardList size={20} color={colors.inkSoft} />
          <AppText variant="small" color={colors.inkSoft} center>Soins</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Médecins spécialistes, bientôt disponible"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.action, styles.comingSoon, { backgroundColor: colors.bg, borderColor: colors.line }]}
        >
          <Stethoscope size={20} color={colors.inkSoft} />
          <AppText variant="small" color={colors.inkSoft} center>Médecins spécialistes</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Informations du proche, bientôt disponible"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.action, styles.comingSoon, { backgroundColor: colors.bg, borderColor: colors.line }]}
        >
          <UserRound size={20} color={colors.inkSoft} />
          <AppText variant="small" color={colors.inkSoft} center>Informations</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Calendrier partagé, bientôt disponible"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.action, styles.comingSoon, { backgroundColor: colors.bg, borderColor: colors.line }]}
        >
          <CalendarDays size={20} color={colors.inkSoft} />
          <AppText variant="small" color={colors.inkSoft} center>Calendrier partagé</AppText>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  action: {
    width: '31%',
    minWidth: 0,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  comingSoon: { opacity: 0.65 },
});
