import React, { useCallback, useState } from 'react';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen, AppText } from '../../../../src/components/ui';
import { voiceMessagesApi } from '../../../../src/api/endpoints';
import { ErrorCard, EmptyCard, LoadingCard } from '../../../../src/features/family/FamilyUi';
import { VoiceMessageList } from '../../../../src/features/family/VoiceMessageList';
import { useRealtime } from '../../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../../src/api/events';
import { VoiceMessage } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { getErrorMessage } from '../../../../src/utils/errorMessage';

/** Liste dédiée à l'écoute des messages vocaux envoyés par le senior. */
export default function SeniorVoiceMessagesScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMessages(await voiceMessagesApi.listForFamily(id));
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoaded(true);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({
    [RealtimeEvents.VOICE_MESSAGE_CREATED]: () => { void load(); },
    [RealtimeEvents.VOICE_MESSAGE_DELETED]: () => { void load(); },
  });

  const displayName = name?.trim() || 'votre proche';

  return (
    <Screen>
      <Stack.Screen options={{ title: `Vocaux de ${displayName}`, headerRight: () => null }} />
      <AppText color={colors.inkSoft}>
        Écoutez ici les messages vocaux envoyés par {displayName}.
      </AppText>
      {!loaded && <LoadingCard label="Je récupère les messages vocaux…" />}
      {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}
      {loaded && !error && messages.length === 0 && (
        <EmptyCard
          title="Aucun message vocal"
          detail={`${displayName} n'a pas encore envoyé de message vocal.`}
          actionLabel="Retour à Aujourd'hui"
          onAction={() => router.replace('/(family)/(tabs)')}
        />
      )}
      {messages.length > 0 && (
        <VoiceMessageList
          messages={messages}
          onMessageDeleted={(messageId) => setMessages((current) => current.filter((message) => message.id !== messageId))}
        />
      )}
    </Screen>
  );
}
