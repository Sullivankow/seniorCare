import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ArrowRight, History, LayoutGrid, UserRound } from 'lucide-react-native';
import { SeniorSummary } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { timeAgo } from '../../utils/time';
import { AppText, Button, Card } from '../../components/ui';
import { AlertLocationButton } from './AlertLocationButton';
import { TodaySummary } from './TodaySummary';

interface Props {
  readonly summary: SeniorSummary;
  readonly onOpen: () => void;
  readonly onServices: () => void;
  readonly onResolveAlert: (alertId: string) => void;
  readonly onManageDay: () => void;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Carte d'un proche sur le tableau de bord.
 * Priorité d'affichage : urgence > pas bien > rien reçu aujourd'hui > tout va bien.
 */
export function SeniorCard({ summary, onOpen, onServices, onResolveAlert, onManageDay, style }: Props) {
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
  let statusBackground = colors.okSoft;
  if (tone === 'danger') {
    accent = colors.danger;
    statusBackground = colors.dangerSoft;
  } else if (tone === 'warn') {
    accent = colors.warn;
    statusBackground = colors.warnSoft;
  }

  const initials = senior.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toLocaleUpperCase('fr-FR');

  return (
    <Card style={[styles.card, style]}>
      <View style={styles.personHeader}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          {initials ? <AppText color={colors.primary} style={styles.initials}>{initials}</AppText> : <UserRound size={23} color={colors.primary} />}
        </View>
        <View style={styles.personDetails}>
          <AppText variant="title" style={styles.name}>{senior.fullName}</AppText>
          <View style={[styles.statusPill, { backgroundColor: statusBackground }]}>
            <View style={[styles.statusDot, { backgroundColor: accent }]} />
            <AppText variant="small" color={accent} style={styles.statusText}>{title}</AppText>
          </View>
        </View>
      </View>
      {!!detail && <AppText variant="small" color={tone === 'danger' ? colors.danger : colors.inkSoft}>{detail}</AppText>}
      <TodaySummary
        lastCheckIn={lastCheckIn}
        tasks={summary.tasksToday}
        appointments={summary.upcomingAppointments}
        onManage={onManageDay}
      />
      {activeAlert && <AlertLocationButton alert={activeAlert} />}
      {activeAlert && <Button variant="danger" label="Marquer comme traitée" onPress={() => onResolveAlert(activeAlert.id)} />}
      <View style={styles.linkActions}>
        <CardLink icon={<History size={17} color={colors.primary} />} label="Historique" onPress={onOpen} />
        <CardLink icon={<LayoutGrid size={17} color={colors.primary} />} label="Services" onPress={onServices} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, borderRadius: 16 },
  personHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  initials: { fontSize: 15, fontWeight: '700' },
  personDetails: { flex: 1, gap: 4 },
  name: { fontSize: 19, lineHeight: 24 },
  statusPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontWeight: '700' },
  linkActions: { flexDirection: 'row', gap: 8 },
  cardLink: { flex: 1, minWidth: 0, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8, borderWidth: 1, borderRadius: 10 },
  cardLinkLabel: { flexShrink: 1, fontWeight: '700' },
});

function CardLink({ icon, label, onPress }: { readonly icon: React.ReactNode; readonly label: string; readonly onPress: () => void }) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.cardLink, { borderColor: colors.line, backgroundColor: colors.bg, opacity: pressed ? 0.72 : 1 }]}
    >
      {icon}
      <AppText variant="small" color={colors.primary} style={styles.cardLinkLabel}>{label}</AppText>
      <ArrowRight size={15} color={colors.primary} />
    </Pressable>
  );
}
