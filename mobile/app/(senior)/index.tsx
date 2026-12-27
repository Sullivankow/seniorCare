import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, ChevronRight, Heart, Images, Mic, Phone, HandHelping } from 'lucide-react-native';
import { Screen, AppText, ErrorText, Button, Card } from '../../src/components/ui';
import { SosButton } from '../../src/features/senior/SosButton';
import { SeniorActionButton } from '../../src/features/senior/SeniorActionButton';
import { SeniorStatusPanel } from '../../src/features/senior/SeniorStatusPanel';
import { SeniorActionConfirmation, SeniorConfirmationKind } from '../../src/features/senior/SeniorActionConfirmation';
import { VoiceMessageRecorder } from '../../src/features/senior/VoiceMessageRecorder';
import { CallContactPicker } from '../../src/features/senior/CallContactPicker';
import { alertsApi, checkinsApi, seniorCalendarApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useRealtime } from '../../src/hooks/useRealtime';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';
import { RealtimeEvents } from '../../src/api/events';
import { Alert, CheckIn, DailyItem } from '../../src/types';
import { useAppearance } from '../../src/context/AppearanceContext';
import { radius, shadow, spacing } from '../../src/theme';
import { getErrorMessage } from '../../src/utils/errorMessage';
import { syncCheckInReminders } from '../../src/services/checkInReminder';
import { getSosCoordinates } from '../../src/services/sosLocation';
import { usePhotoNotifications } from '../../src/features/photos/PhotoNotificationContext';
import { HelpRequestSheet } from '../../src/features/senior/HelpRequestSheet';

/** Tableau de bord senior : une action principale évidente, le reste en tuiles calmes. */
export default function SeniorHome() {
  const { user } = useAuth();
  const { hasUnreadPhotos, unreadPhotoCount, checkForNewPhotos } = usePhotoNotifications();
  const { colors } = useAppearance();
  const { width } = useWindowDimensions();
  const [todayKey, setTodayKey] = useState(() => localDateKey(new Date()));
  const [last, setLast] = useState<CheckIn | null>(null);
  const [activeAlert, setActiveAlert] = useState<Alert | null>(null);
  const [nextItem, setNextItem] = useState<DailyItem | null>(null);
  const [confirmation, setConfirmation] = useState<SeniorConfirmationKind | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [voiceRecorderVisible, setVoiceRecorderVisible] = useState(false);
  const [callContactPickerVisible, setCallContactPickerVisible] = useState(false);
  const [helpRequestVisible, setHelpRequestVisible] = useState(false);

  // Réévalue le pointage du jour même si l'écran reste ouvert au passage à minuit.
  useEffect(() => {
    const timer = setInterval(() => setTodayKey(localDateKey(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    try {
      const [c, a] = await Promise.all([checkinsApi.last(), alertsApi.myActive()]);
      setLast(c);
      setActiveAlert(a);
      if (user?.id) void syncCheckInReminders(user.id, c?.createdAt ?? null).catch(() => undefined);
      setConfirmation((current) => current === 'SOS' && !a ? null : current);
      setLoadError(null);
    } catch (error: unknown) {
      setLoadError(getErrorMessage(error));
    } finally {
      setInitialLoading(false);
    }
    // Prochain rendez-vous : lecture seule de l'agenda partagé existant.
    // En cas d'échec ou d'agenda vide, la carte est simplement masquée.
    try {
      const now = new Date();
      const horizon = new Date(now);
      horizon.setDate(horizon.getDate() + 14);
      const items = await seniorCalendarApi.list(now, horizon);
      const upcoming = items
        .filter((item) => !item.completed && new Date(item.scheduledAt).getTime() >= now.getTime())
        .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt));
      setNextItem(upcoming[0] ?? null);
    } catch {
      setNextItem(null);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useFocusEffect(useCallback(() => {
    void checkForNewPhotos();
  }, [checkForNewPhotos]));

  // Si un proche clôture l'alerte, l'écran se met à jour tout seul
  useRealtime({ [RealtimeEvents.ALERT_RESOLVED]: () => load() });

  const sendCheckIn = useAsyncAction(async () => {
    const checkIn = await checkinsApi.create('OK');
    setLast(checkIn);
    if (user?.id) void syncCheckInReminders(user.id, checkIn.createdAt).catch(() => undefined);
    setConfirmation('OK');
  });
  const sendNotGreat = useAsyncAction(async () => {
    const checkIn = await checkinsApi.create('NOT_GREAT', 'Pas très en forme');
    setLast(checkIn);
    if (user?.id) void syncCheckInReminders(user.id, checkIn.createdAt).catch(() => undefined);
    setConfirmation('NOT_GREAT');
  });
  const triggerSos = useAsyncAction(async () => {
    // L'alerte part immédiatement ; la position GPS s'y attache ensuite, sans jamais retarder le SOS.
    const alert = await alertsApi.create("J'ai besoin d'aide");
    setActiveAlert(alert);
    setConfirmation('SOS');
    // La demande d'autorisation GPS apparaît après l'envoi : l'alerte est déjà partie.
    void getSosCoordinates()
      .then((coordinates) => coordinates && alertsApi.updatePosition(alert.id, coordinates))
      .catch(() => undefined);
  });
  const cancelSos = useAsyncAction(async (id: string) => {
    await alertsApi.resolve(id);
    setActiveAlert(null);
    setConfirmation(null);
  });

  const firstName = user?.fullName.split(' ')[0];
  const doneToday = Boolean(last && localDateKey(new Date(last.createdAt)) === todayKey && last.status === 'OK');
  const statusText = checkInStatusText(last, todayKey);
  const error = loadError ?? sendCheckIn.error ?? sendNotGreat.error ?? triggerSos.error ?? cancelSos.error;
  const twoColumns = width >= 360;

  const tiles = [
    {
      key: 'call',
      title: 'Appeler un proche',
      subtitle: 'Appel direct',
      icon: <Phone size={26} color={colors.accentTeal} strokeWidth={2.2} />,
      iconBackground: colors.accentTealSoft,
      onPress: () => setCallContactPickerVisible(true),
      badgeCount: 0,
    },
    {
      key: 'voice',
      title: 'Message vocal',
      subtitle: 'Parler sans écrire',
      icon: <Mic size={26} color={colors.accentRose} strokeWidth={2.2} />,
      iconBackground: colors.accentRoseSoft,
      onPress: () => setVoiceRecorderVisible(true),
      badgeCount: 0,
    },
    {
      key: 'photos',
      title: 'Photos de famille',
      subtitle: hasUnreadPhotos ? 'Nouvelles photos reçues' : 'Voir vos proches',
      icon: <Images size={26} color={colors.accentAmber} strokeWidth={2.2} />,
      iconBackground: colors.accentAmberSoft,
      onPress: () => router.push('/photos'),
      badgeCount: unreadPhotoCount,
    },
    {
      key: 'agenda',
      title: 'Mon agenda',
      subtitle: 'Rendez-vous et tâches',
      icon: <CalendarDays size={26} color={colors.accentGreen} strokeWidth={2.2} />,
      iconBackground: colors.accentGreenSoft,
      onPress: () => router.push('/calendar'),
      badgeCount: 0,
    },
    {
      key: 'help', title: 'Demander de l’aide', subtitle: 'Courses, trajet, ménage…',
      icon: <HandHelping size={26} color={colors.accentTeal} strokeWidth={2.2} />,
      iconBackground: colors.accentTealSoft, onPress: () => setHelpRequestVisible(true), badgeCount: 0,
    },
  ];

  return (
    <>
      <Screen
        reserveTabBarSpace
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
        }
      >
        {initialLoading && <Card style={styles.loadingCard}><ActivityIndicator color={colors.primary} /><AppText color={colors.inkSoft}>Je prépare votre accueil…</AppText></Card>}
        {!initialLoading && loadError && !last && <Card style={styles.loadingCard}><AppText variant="title">Vos informations ne sont pas disponibles</AppText><AppText color={colors.inkSoft}>{loadError}</AppText><Button label="Réessayer" variant="ghost" onPress={() => { setInitialLoading(true); void load(); }} /></Card>}
        <SeniorStatusPanel />
        <View style={styles.welcome}>
          <AppText variant="huge">Bonjour{firstName ? `, ${firstName}` : ''}</AppText>
          <AppText color={colors.inkSoft}>Choisissez simplement ce que vous souhaitez faire.</AppText>
        </View>

        {activeAlert ? (
          <SeniorActionConfirmation
            kind="SOS"
            onCancel={() => cancelSos.run(activeAlert.id)}
            cancelLoading={cancelSos.loading}
          />
        ) : (
          <>
            {confirmation && (
              <SeniorActionConfirmation
                kind={confirmation}
                onDismiss={() => setConfirmation(null)}
              />
            )}
            <SeniorActionButton
              statusText={statusText}
              doneToday={doneToday}
              onPress={() => sendCheckIn.run()}
              loading={sendCheckIn.loading}
            />

            {nextItem && <NextItemCard item={nextItem} onPress={() => router.push('/calendar')} />}

            <AppText style={styles.sectionTitle}>Parler avec mes proches</AppText>
            <View style={styles.tiles}>
              {tiles.map(({ key, ...tile }) => (
                <QuickAction key={key} twoColumns={twoColumns} {...tile} />
              ))}
            </View>

            <AppText style={styles.sectionTitle}>Besoin d’aide aujourd’hui ?</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Je ne suis pas très en forme. Prévenir mes proches"
              disabled={sendNotGreat.loading}
              onPress={() => sendNotGreat.run()}
              style={({ pressed }) => [
                styles.notGreat,
                { backgroundColor: colors.warnSoft },
                pressed && styles.pressed,
                sendNotGreat.loading && styles.disabled,
              ]}
            >
              <View style={[styles.notGreatIcon, { backgroundColor: colors.surface }]}>
                <Heart size={24} color={colors.warn} strokeWidth={2.2} />
              </View>
              <View style={styles.notGreatCopy}>
                <AppText color={colors.warn} style={styles.notGreatTitle}>
                  Je ne suis pas très en forme
                </AppText>
                <AppText variant="small" color={colors.warn}>
                  Vos proches seront prévenus en douceur.
                </AppText>
              </View>
              <ChevronRight size={24} color={colors.warn} />
            </Pressable>
            <SosButton onTrigger={() => triggerSos.run()} disabled={triggerSos.loading} />
          </>
        )}

        <ErrorText message={initialLoading || (!last && loadError) ? null : error} />
      </Screen>
      <VoiceMessageRecorder
        visible={voiceRecorderVisible}
        onClose={() => setVoiceRecorderVisible(false)}
        onMessageSent={() => { void load(); }}
      />
      <CallContactPicker
        visible={callContactPickerVisible}
        onClose={() => setCallContactPickerVisible(false)}
      />
      <HelpRequestSheet visible={helpRequestVisible} onClose={() => setHelpRequestVisible(false)} />
    </>
  );
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** État du check-in dit en mots, pour ne jamais dépendre de la couleur seule. */
function checkInStatusText(last: CheckIn | null, todayKey: string): string {
  if (!last) return 'Votre famille sera prévenue quand vous donnerez de vos nouvelles.';
  const sentAt = new Date(last.createdAt);
  const time = sentAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (localDateKey(sentAt) === todayKey) {
    return last.status === 'OK'
      ? `Signe envoyé aujourd’hui à ${time}.`
      : `Message envoyé aujourd’hui à ${time}.`;
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (localDateKey(sentAt) === localDateKey(yesterday)) {
    return `Dernier signe envoyé hier à ${time}.`;
  }
  return `Dernier signe envoyé le ${sentAt.toLocaleDateString('fr-FR')} à ${time}.`;
}

function NextItemCard({ item, onPress }: { readonly item: DailyItem; readonly onPress: () => void }) {
  const { colors } = useAppearance();
  const start = new Date(item.scheduledAt);
  const isToday = localDateKey(start) === localDateKey(new Date());
  const dayLabel = isToday
    ? 'Aujourd’hui'
    : start.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const kindLabel = item.type === 'APPOINTMENT' ? 'Prochain rendez-vous' : 'À venir';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kindLabel} : ${item.title}, ${dayLabel} à ${time}. Ouvrir mon agenda`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.nextCard,
        { backgroundColor: colors.surface, borderColor: colors.line },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.nextBar, { backgroundColor: item.type === 'APPOINTMENT' ? colors.primary : colors.ok }]} />
      <View style={styles.nextCopy}>
        <AppText variant="small" color={colors.primary} style={styles.nextKind}>
          {kindLabel.toUpperCase()}
        </AppText>
        <AppText style={styles.nextTitle}>{item.title}</AppText>
        <AppText variant="small" color={colors.inkSoft}>
          {dayLabel} à {time}{item.location ? ` · ${item.location}` : ''}
        </AppText>
      </View>
      <ChevronRight size={24} color={colors.inkSoft} />
    </Pressable>
  );
}

/** Tuiles secondaires blanches, icônes pastel différenciées, badge nombre pour les photos. */
function QuickAction({ title, subtitle, icon, iconBackground, onPress, badgeCount, twoColumns }: {
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactNode;
  readonly iconBackground: string;
  readonly onPress: () => void;
  readonly badgeCount: number;
  readonly twoColumns: boolean;
}) {
  const { colors } = useAppearance();
  const badgeLabel = badgeCount > 0 ? `, ${badgeCount} nouvelles photos` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}${badgeLabel}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        twoColumns ? styles.tileHalf : styles.tileFull,
        { backgroundColor: colors.surface, borderColor: colors.line },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.tileIcon, { backgroundColor: iconBackground }]}>{icon}</View>
      <View style={styles.tileCopy}>
        <AppText style={styles.tileTitle}>{title}</AppText>
        <AppText variant="small" color={colors.inkSoft}>{subtitle}</AppText>
      </View>
      {badgeCount > 0 && (
        <View style={[styles.badge, { backgroundColor: colors.danger }]}>
          <AppText color={colors.white} style={styles.badgeText}>
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loadingCard: { alignItems: 'center', gap: 12 },
  welcome: { gap: spacing.xs },
  sectionTitle: { fontWeight: '800', marginTop: spacing.xs },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    minHeight: 124,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: 16,
    gap: 10,
    ...shadow.card,
  },
  tileHalf: { flexBasis: '47%', flexGrow: 1 },
  tileFull: { flexBasis: '100%' },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.icon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCopy: { gap: 2 },
  tileTitle: { fontWeight: '800' },
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
    minWidth: 26,
    height: 26,
    paddingHorizontal: 7,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 13.5, lineHeight: 16, fontWeight: '800' },
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: 18,
    ...shadow.card,
  },
  nextBar: { width: 5, alignSelf: 'stretch', borderRadius: radius.pill },
  nextCopy: { flex: 1, gap: 2 },
  nextKind: { fontWeight: '800', letterSpacing: 0.8 },
  nextTitle: { fontWeight: '800' },
  notGreat: {
    minHeight: 76,
    borderRadius: radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  notGreatIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notGreatCopy: { flex: 1, gap: 2 },
  notGreatTitle: { fontWeight: '800' },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.6 },
});
