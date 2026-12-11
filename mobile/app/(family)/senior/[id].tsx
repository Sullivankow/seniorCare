import React, { useCallback, useState } from 'react';
import { Alert as NativeAlert, Platform } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen, AppText, Card, ErrorText } from '../../../src/components/ui';
import { familyApi, voiceMessagesApi } from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { formatDateTime } from '../../../src/utils/time';
import { Alert, CheckIn, VoiceMessage } from '../../../src/types';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { getErrorMessage } from '../../../src/utils/errorMessage';
import { VoiceMessageList } from '../../../src/features/family/VoiceMessageList';
import { AlertLocationButton } from '../../../src/features/family/AlertLocationButton';
import { SwipeToDelete } from '../../../src/features/family/SwipeToDelete';

/** Une ligne de la chronologie : pointage ou alerte, triés par date. */
type Entry =
  | { kind: 'checkin'; id: string; at: string; data: CheckIn }
  | { kind: 'alert'; id: string; at: string; data: Alert };

export default function SeniorHistoryScreen() {
  const { id, name, alertId } = useLocalSearchParams<{ id: string; name?: string; alertId?: string }>();
  const { colors } = useAppearance();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deletingCheckInId, setDeletingCheckInId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [checkins, alerts, messages] = await Promise.all([
        familyApi.checkins(id),
        familyApi.alerts(id),
        voiceMessagesApi.listForFamily(id),
      ]);
      const merged: Entry[] = [
        ...checkins.map((c): Entry => ({ kind: 'checkin', id: c.id, at: c.createdAt, data: c })),
        ...alerts.map((a): Entry => ({ kind: 'alert', id: a.id, at: a.createdAt, data: a })),
      ].sort((x, y) => (x.at < y.at ? 1 : -1));
      setEntries(merged);
      setVoiceMessages(messages);
      setError(null);
    } catch (error: unknown) {
      setError(getErrorMessage(error));
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({
    [RealtimeEvents.CHECKIN_CREATED]: () => { void load(); },
    [RealtimeEvents.CHECKIN_DELETED]: () => { void load(); },
    [RealtimeEvents.ALERT_CREATED]: () => { void load(); },
    [RealtimeEvents.ALERT_RESOLVED]: () => { void load(); },
    [RealtimeEvents.ALERT_DELETED]: () => { void load(); },
    [RealtimeEvents.VOICE_MESSAGE_CREATED]: () => { void load(); },
    [RealtimeEvents.VOICE_MESSAGE_DELETED]: () => { void load(); },
  });

  const deleteCheckIn = async (checkIn: CheckIn) => {
    setError(null);
    setDeletingCheckInId(checkIn.id);
    try {
      await familyApi.deleteCheckIn(id, checkIn.id);
      setEntries((current) => current.filter((entry) => entry.id !== checkIn.id));
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeletingCheckInId(null);
    }
  };

  const confirmDeleteCheckIn = (checkIn: CheckIn) => {
    const onConfirm = () => { void deleteCheckIn(checkIn); };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Supprimer ce pointage de l’historique ?')) onConfirm();
      return;
    }

    NativeAlert.alert('Supprimer ce pointage ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: onConfirm },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: name ? `Historique de ${name}` : 'Historique', headerRight: () => null }} />
      <ErrorText message={error} />
      {entries.length === 0 && voiceMessages.length === 0 && <AppText>Aucun évènement pour l'instant.</AppText>}

      {entries.map((e) =>
        e.kind === 'alert' ? (
          <Card key={`a-${e.id}`} tone="danger">
            <AppText style={{ fontWeight: '700' }} color={colors.danger}>Urgence</AppText>
            {e.id === alertId && <AppText style={{ fontWeight: '700' }}>Alerte ouverte depuis la notification</AppText>}
            <AppText variant="small">
              {formatDateTime(e.at)} · {e.data.status === 'ACTIVE' ? 'en cours' : 'traitée'}
            </AppText>
            <AlertLocationButton alert={e.data} />
          </Card>
        ) : (
          <SwipeToDelete
            key={`c-${e.id}`}
            disabled={deletingCheckInId !== null}
            accessibilityLabel="Supprimer ce pointage"
            onDelete={() => confirmDeleteCheckIn(e.data)}
          >
            <Card tone={e.data.status === 'OK' ? 'ok' : 'warn'}>
              <AppText style={{ fontWeight: '700' }}>{e.data.status === 'OK' ? 'Tout va bien' : 'Pas très en forme'}</AppText>
              <AppText variant="small">{formatDateTime(e.at)}</AppText>
            </Card>
          </SwipeToDelete>
        ),
      )}
      <VoiceMessageList
        messages={voiceMessages}
        onMessageDeleted={(messageId) => {
          setVoiceMessages((current) => current.filter((message) => message.id !== messageId));
        }}
      />
    </Screen>
  );
}

