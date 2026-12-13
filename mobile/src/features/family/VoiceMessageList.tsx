import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { preload, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Mic, Pause, Play, Trash2 } from 'lucide-react-native';
import { AppText, Card, ErrorText } from '../../components/ui';
import { voiceMessagesApi } from '../../api/endpoints';
import { API_URL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { VoiceMessage } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateTime } from '../../utils/time';

interface Props {
  readonly messages: readonly VoiceMessage[];
  readonly onMessageDeleted: (messageId: string) => void;
  /** Lecteur compact sans en-tête, pour la timeline de la fiche du proche. */
  readonly compact?: boolean;
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

interface RemoteAudioSource {
  readonly uri: string;
  readonly headers: { readonly Authorization: string };
}

async function prepareAudioSource(
  message: VoiceMessage,
  source: RemoteAudioSource,
): Promise<{ source: string | RemoteAudioSource; localFile?: File }> {
  if (Platform.OS === 'web') {
    await preload(source);
    return { source };
  }

  if (Platform.OS === 'ios') {
    const mimeType = message.mimeType.split(';')[0].trim().toLowerCase();
    if (mimeType === 'audio/webm') {
      throw new Error('Ce message est au format WebM et ne peut pas être lu sur iPhone.');
    }

    const extension = mimeType === 'audio/aac' ? 'aac' : 'm4a';
    const localFile = await File.downloadFileAsync(
      source.uri,
      new File(Paths.cache, `voice-message-${message.id}.${extension}`),
      { headers: source.headers, idempotent: true },
    );
    return { source: localFile.uri, localFile };
  }

  return { source };
}

export function VoiceMessageList({ messages, onMessageDeleted, compact = false }: Props) {
  const { token } = useAuth();
  const { colors } = useAppearance();
  // Un seul lecteur natif sert toute la liste, même quand plusieurs messages sont présents.
  const player = useAudioPlayer(null, { updateInterval: 1000, downloadFirst: true });
  const playerState = useAudioPlayerStatus(player);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const cachedAudioFile = useRef<File | null>(null);

  useEffect(() => {
    if (playerState.didJustFinish) setActiveMessageId(null);
  }, [playerState.didJustFinish]);

  useEffect(() => () => cachedAudioFile.current?.delete(), []);

  const playMessage = async (message: VoiceMessage) => {
    if (!token) return;
    if (activeMessageId === message.id) {
      if (playerState.playing) player.pause();
      else player.play();
      return;
    }

    setPlaybackError(null);
    const source = {
      uri: `${API_URL}/voice-messages/${message.id}/audio`,
      headers: { Authorization: `Bearer ${token}` },
    };

    try {
      const preparedAudio = await prepareAudioSource(message, source);
      player.replace(preparedAudio.source);
      if (preparedAudio.localFile) {
        const previousFile = cachedAudioFile.current;
        cachedAudioFile.current = preparedAudio.localFile;
        if (previousFile && previousFile.uri !== preparedAudio.localFile.uri) previousFile.delete();
      }
      setActiveMessageId(message.id);
      player.play();
    } catch (error: unknown) {
      setPlaybackError(error instanceof Error ? error.message : 'Impossible de charger le message vocal.');
    }
  };

  const deleteMessage = async (message: VoiceMessage) => {
    if (!token || deletingMessageId) return;
    setDeleteError(null);
    setDeletingMessageId(message.id);
    try {
      if (activeMessageId === message.id) {
        player.pause();
        player.replace(null);
        setActiveMessageId(null);
      }
      await voiceMessagesApi.deleteForFamily(message.seniorId, message.id);
      onMessageDeleted(message.id);
    } catch (error: unknown) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeletingMessageId(null);
    }
  };

  const confirmDelete = (message: VoiceMessage) => {
    const title = 'Supprimer ce message vocal ?';
    const onConfirm = () => { void deleteMessage(message); };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(title)) onConfirm();
      return;
    }

    Alert.alert(title, 'Il sera supprimé pour tous les proches reliés.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: onConfirm },
    ]);
  };

  const renderMessage = (message: VoiceMessage, compact: boolean) => {
    const isActive = activeMessageId === message.id;
    const playing = isActive && playerState.playing;
    const label = isActive && playerState.isBuffering
      ? 'Chargement du message vocal'
      : playing ? 'Mettre le message vocal en pause' : 'Écouter le message vocal';
    // Onde décorative stable par message : repère visuel, pas une fausse donnée audio.
    const bars = [10, 18, 13, 22, 15, 20, 11, 17, 14, 21, 12, 16];
    return (
      <View key={message.id} style={compact ? styles.compactRow : styles.messageRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => { void playMessage(message); }}
          style={({ pressed }) => [styles.playButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
        >
          {playing ? <Pause size={20} color={colors.white} /> : <Play size={20} color={colors.white} />}
        </Pressable>
        <View style={styles.wave} accessibilityElementsHidden>
          {bars.map((height, index) => (
            <View
              key={index}
              style={{
                width: 3, height, borderRadius: 2,
                backgroundColor: isActive && index < 6 ? colors.primary : colors.line,
              }}
            />
          ))}
        </View>
        <View style={styles.messageDetails}>
          <AppText variant="small" color={colors.ink} style={styles.duration}>{formatDuration(message.durationSeconds)}</AppText>
          {!compact && <AppText variant="small" color={colors.inkSoft}>{formatDateTime(message.createdAt)}</AppText>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Supprimer ce message vocal"
          disabled={deletingMessageId !== null}
          onPress={() => confirmDelete(message)}
          style={({ pressed }) => [styles.deleteButton, { opacity: deletingMessageId === message.id ? 0.4 : pressed ? 0.7 : 1 }]}
        >
          <Trash2 size={18} color={colors.inkSoft} />
        </Pressable>
      </View>
    );
  };

  if (compact) {
    return (
      <View style={styles.compactSection}>
        {messages.map((message) => renderMessage(message, true))}
        <ErrorText message={deleteError ?? playbackError ?? playerState.error} />
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Mic size={20} color={colors.ok} />
        <AppText variant="title">Messages vocaux</AppText>
      </View>
      {messages.length === 0 ? (
        <AppText variant="small" color={colors.inkSoft}>Aucun message vocal pour le moment.</AppText>
      ) : messages.map((message) => (
        <Card key={message.id} style={styles.messageCard}>{renderMessage(message, false)}</Card>
      ))}
      <ErrorText message={deleteError ?? playbackError ?? playerState.error} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  compactSection: { gap: spacing.xs },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  messageCard: { paddingVertical: 10, paddingHorizontal: 12 },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52 },
  playButton: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  messageDetails: { flex: 1, gap: 1 },
  duration: { fontSize: 13, fontWeight: '600' },
  deleteButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
