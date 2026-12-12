import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Check, ChevronRight, CircleCheck, Images, Mic, Phone, Play } from 'lucide-react-native';
import { Screen, AppText, Button, ErrorText } from '../../src/components/ui';
import { SosButton } from '../../src/features/senior/SosButton';
import { SeniorActionButton } from '../../src/features/senior/SeniorActionButton';
import { SeniorStatusPanel } from '../../src/features/senior/SeniorStatusPanel';
import { SeniorActionConfirmation, SeniorConfirmationKind } from '../../src/features/senior/SeniorActionConfirmation';
import { VoiceMessageRecorder } from '../../src/features/senior/VoiceMessageRecorder';
import { CallContactPicker } from '../../src/features/senior/CallContactPicker';
import { alertsApi, checkinsApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/context/AuthContext';
import { useRealtime } from '../../src/hooks/useRealtime';
import { useAsyncAction } from '../../src/hooks/useAsyncAction';
import { RealtimeEvents } from '../../src/api/events';
import { timeAgo } from '../../src/utils/time';
import { Alert, CheckIn } from '../../src/types';
import { useAppearance } from '../../src/context/AppearanceContext';
import { radius, spacing } from '../../src/theme';
import { getErrorMessage } from '../../src/utils/errorMessage';
import { syncCheckInReminders } from '../../src/services/checkInReminder';
import { getSosCoordinates } from '../../src/services/sosLocation';
import { usePhotoNotifications } from '../../src/features/photos/PhotoNotificationContext';

/** Tableau de bord senior : actions principales et urgence accessibles en un toucher. */
export default function SeniorHome() {
  const { user } = useAuth();
  const { hasUnreadPhotos, unreadPhotoCount, checkForNewPhotos } = usePhotoNotifications();
  const { colors } = useAppearance();
  const { width } = useWindowDimensions();
  const [todayKey, setTodayKey] = useState(() => localDateKey(new Date()));
  const [last, setLast] = useState<CheckIn | null>(null);
  const [activeAlert, setActiveAlert] = useState<Alert | null>(null);
  const [confirmation, setConfirmation] = useState<SeniorConfirmationKind | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [voiceRecorderVisible, setVoiceRecorderVisible] = useState(false);
  const [callContactPickerVisible, setCallContactPickerVisible] = useState(false);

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
    const coordinates = await getSosCoordinates();
    const alert = await alertsApi.create("J'ai besoin d'aide", coordinates ?? undefined);
    setActiveAlert(alert);
    setConfirmation('SOS');
  });
  const cancelSos = useAsyncAction(async (id: string) => {
    await alertsApi.resolve(id);
    setActiveAlert(null);
    setConfirmation(null);
  });

  const firstName = user?.fullName.split(' ')[0];
  const todayStatus = last && localDateKey(new Date(last.createdAt)) === todayKey ? last.status : null;
  const error = loadError ?? sendCheckIn.error ?? sendNotGreat.error ?? triggerSos.error ?? cancelSos.error;

  let columns = 1;
  if (width >= 900) {
    columns = 4;
  } else if (width >= 360) {
    columns = 2;
  }
  const actions = [
    {
      key: 'checkin',
      title: 'Je vais bien',
      subtitle: todayStatus === 'OK' ? 'Envoyer un nouveau signe à mes proches' : 'Prévenir mes proches en un toucher',
      icon: <CircleCheck size={28} color={colors.white} strokeWidth={2.4} />,
      trailing: <Check size={22} color={colors.white} strokeWidth={2.8} />,
      color: todayStatus === 'OK' ? colors.seniorOk : colors.danger,
      onPress: () => sendCheckIn.run(),
      loading: sendCheckIn.loading,
      hasNotification: false,
    },
    {
      key: 'call',
      title: 'Appeler un proche',
      subtitle: 'Appel direct',
      icon: <Phone size={28} color={colors.white} strokeWidth={2.2} />,
      trailing: <ChevronRight size={22} color={colors.white} strokeWidth={2.4} />,
      color: colors.seniorBlue,
      onPress: () => setCallContactPickerVisible(true),
      hasNotification: false,
    },
    {
      key: 'voice',
      title: 'Message vocal',
      subtitle: 'Parler sans écrire',
      icon: <Mic size={28} color={colors.white} strokeWidth={2.2} />,
      trailing: <Play size={20} color={colors.white} strokeWidth={2.4} />,
      color: colors.seniorPurple,
      onPress: () => setVoiceRecorderVisible(true),
      hasNotification: false,
    },
    {
      key: 'photos',
      title: 'Photo de famille',
      subtitle: 'Voir les photos de vos proches',
      icon: <Images size={28} color={colors.white} strokeWidth={2.2} />,
      trailing: <ChevronRight size={22} color={colors.white} strokeWidth={2.4} />,
      color: colors.seniorOrange,
      onPress: () => router.push('/photos'),
      hasNotification: hasUnreadPhotos,
      notificationCount: unreadPhotoCount,
    },
  ];
  const checkInAction = actions[0];
  const { key: checkInKey, ...checkInButton } = checkInAction;
  const secondaryActions = actions.slice(1);

  return (
    <>
      <Screen
        reserveTabBarSpace
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
        }
      >
        <SeniorStatusPanel />
        <View style={styles.welcome}>
          <AppText variant="small" color={colors.primary} style={styles.eyebrow}>VOTRE JOURNÉE</AppText>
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
            {/* La confirmation quotidienne est l'action principale ; les autres raccourcis restent visibles sans rivaliser avec elle. */}
            <SeniorActionButton key={checkInKey} {...checkInButton} />
            <AppText variant="title" style={styles.sectionTitle}>Parler avec mes proches</AppText>
            <View style={[styles.quickLinks, columns > 1 && styles.quickLinksWide]}>
              {secondaryActions.map(({ key, ...action }) => (
                <QuickAction key={key} {...action} />
              ))}
            </View>
            <View style={styles.lastMessage}>
              <AppText center color={colors.inkSoft}>
                {last ? `Dernier message envoyé ${timeAgo(last.createdAt)}` : "Votre famille sera prévenue quand vous donnerez de vos nouvelles."}
              </AppText>
            </View>
            <View style={styles.helpSection}>
              <AppText variant="title">Besoin d’aide aujourd’hui ?</AppText>
              <Button variant="warning" label="Je ne suis pas très en forme" onPress={() => sendNotGreat.run()} loading={sendNotGreat.loading} />
              <SosButton onTrigger={() => triggerSos.run()} disabled={triggerSos.loading} />
            </View>
          </>
        )}

        <ErrorText message={error} />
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
    </>
  );
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

const styles = StyleSheet.create({
  welcome: { gap: spacing.xs, paddingVertical: spacing.xs },
  eyebrow: { fontWeight: '700', letterSpacing: 1 },
  sectionTitle: { marginTop: spacing.xs },
  quickLinks: { gap: spacing.sm },
  quickLinksWide: { flexDirection: 'row', flexWrap: 'wrap' },
  quickLink: { minHeight: 76, flexGrow: 1, flexBasis: 240, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  quickIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  quickCopy: { flex: 1, gap: 2 },
  unreadDot: { width: 12, height: 12, borderRadius: 6 },
  lastMessage: { borderRadius: radius.md, padding: spacing.md, backgroundColor: 'rgba(0,0,0,0.035)' },
  helpSection: { gap: spacing.sm, paddingTop: spacing.sm },
});

/** Lignes de raccourcis secondaires, moins visuellement fortes que le bilan quotidien. */
function QuickAction({ title, subtitle, icon, color, onPress, hasNotification, notificationCount }: {
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactNode;
  readonly color: string;
  readonly onPress: () => void;
  readonly hasNotification?: boolean;
  readonly notificationCount?: number;
}) {
  const { colors } = useAppearance();
  const badgeLabel = notificationCount ? `, ${notificationCount} nouvelles photos` : hasNotification ? ', nouvelle photo' : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}${badgeLabel}`}
      onPress={onPress}
      style={({ pressed }) => [styles.quickLink, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.78 : 1 }]}
    >
      <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>{React.cloneElement(icon as React.ReactElement<{ color?: string }>, { color })}</View>
      <View style={styles.quickCopy}>
        <AppText style={{ fontWeight: '700' }}>{title}</AppText>
        <AppText variant="small" color={colors.inkSoft}>{subtitle}</AppText>
      </View>
      {(hasNotification ?? false) && <View style={[styles.unreadDot, { backgroundColor: colors.danger }]} />}
    </Pressable>
  );
}
