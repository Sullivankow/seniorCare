import React, { useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { CircleCheck, MapPin, Navigation, Phone, Share2, Siren } from 'lucide-react-native';
import { AppText, Button, Card } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { alertsApi } from '../../api/endpoints';
import { SeniorSummary } from '../../types';
import { radius, spacing } from '../../theme';
import { formatDateTime, timeAgo } from '../../utils/time';
import { getErrorMessage } from '../../utils/errorMessage';
import { toTelUrl } from '../../utils/phone';
import { confirmDestructiveAction } from '../../utils/confirmDestructiveAction';
import { SeniorAvatar } from './FamilyUi';
import { firstName } from './familyStatus';

interface Props {
  readonly summary: SeniorSummary;
  readonly currentUserId?: string;
  readonly onChanged: () => void;
}

/**
 * Mode urgence : rien d'autre que l'essentiel pour agir.
 * La position n'existe que si le senior l'a partagée au moment du SOS.
 */
export function EmergencyPanel({ summary, currentUserId, onChanged }: Props) {
  const { colors } = useAppearance();
  const [busy, setBusy] = useState<'handle' | 'resolve' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alert = summary.activeAlert;
  if (!alert) return null;
  const name = firstName(summary.senior.fullName);
  const hasPosition = typeof alert.latitude === 'number' && typeof alert.longitude === 'number';
  const handledByMe = Boolean(currentUserId && alert.handledById === currentUserId);

  const open = async (url: string) => {
    try { await Linking.openURL(url); }
    catch { setError("Impossible d'ouvrir cette application sur cet appareil."); }
  };

  const share = async () => {
    const position = hasPosition
      ? `\nPosition partagée : https://www.google.com/maps/search/?api=1&query=${alert.latitude},${alert.longitude}`
      : '';
    try {
      await Share.share({
        message: `Urgence SeniorCare : ${summary.senior.fullName} a déclenché un SOS ${timeAgo(alert.createdAt)}.${position}`,
      });
    } catch {
      setError('Le partage a été annulé ou indisponible.');
    }
  };

  const act = async (kind: 'handle' | 'resolve') => {
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'handle') await alertsApi.handle(alert.id);
      else await alertsApi.resolve(alert.id);
      onChanged();
    } catch (actError: unknown) {
      setError(getErrorMessage(actError));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card style={[styles.card, { borderColor: colors.danger }]}>
      <View style={[styles.banner, { backgroundColor: colors.danger }]}>
        <Siren size={20} color={colors.white} />
        <View style={styles.bannerText}>
          <AppText color={colors.white} style={styles.bannerTitle}>Urgence en cours</AppText>
          <AppText variant="small" color={colors.white}>
            {summary.senior.fullName} · SOS {timeAgo(alert.createdAt)} · {formatDateTime(alert.createdAt)}
          </AppText>
        </View>
      </View>

      {alert.message ? <AppText>« {alert.message} »</AppText> : null}

      {hasPosition ? (
        <View style={[styles.mapCard, { backgroundColor: colors.primarySoft, borderColor: colors.line }]}>
          <View style={styles.mapPin}>
            <SeniorAvatar
              seniorId={summary.senior.id}
              fullName={summary.senior.fullName}
              profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt}
              size={44}
            />
            <MapPin size={22} color={colors.danger} />
          </View>
          <AppText style={styles.mapTitle}>Position partagée au moment du SOS</AppText>
          <AppText variant="small" color={colors.inkSoft}>
            {alert.latitude?.toFixed(5)}, {alert.longitude?.toFixed(5)} · reçue {timeAgo(alert.createdAt)}
          </AppText>
          <AppText variant="small" color={colors.inkSoft}>
            La position n'est partagée qu'en cas de SOS, jamais en continu.
          </AppText>
        </View>
      ) : (
        <AppText variant="small" color={colors.inkSoft}>
          Aucune position partagée pour ce SOS. Appelez {name} pour savoir où il ou elle se trouve.
        </AppText>
      )}

      <View style={styles.grid}>
        <EmergencyAction
          icon={<Phone size={19} color={colors.white} />}
          label={`Appeler ${name}`}
          background={colors.danger}
          foreground={colors.white}
          disabled={!summary.senior.phone}
          onPress={() => {
            const url = toTelUrl(summary.senior.phone);
            if (url) void open(url);
          }}
        />
        <EmergencyAction
          icon={<Navigation size={19} color={colors.ink} />}
          label="Itinéraire"
          background={colors.surface}
          foreground={colors.ink}
          disabled={!hasPosition}
          onPress={() => { void open(`https://www.google.com/maps/dir/?api=1&destination=${alert.latitude},${alert.longitude}`); }}
        />
        <EmergencyAction
          icon={<Siren size={19} color={colors.danger} />}
          label="Appeler les secours"
          background={colors.dangerSoft}
          foreground={colors.danger}
          onPress={() => { void open('tel:112'); }}
        />
        <EmergencyAction
          icon={<Share2 size={19} color={colors.ink} />}
          label="Partager aux proches"
          background={colors.surface}
          foreground={colors.ink}
          onPress={() => { void share(); }}
        />
      </View>
      {!summary.senior.phone && (
        <AppText variant="small" color={colors.inkSoft}>
          Le numéro de {name} n'est pas encore renseigné dans son profil.
        </AppText>
      )}

      <View style={[styles.coordination, { backgroundColor: colors.bg, borderColor: colors.line }]}>
        <AppText variant="small" color={colors.inkSoft}>Coordination familiale</AppText>
        {alert.handledByName ? (
          <AppText>
            {handledByMe ? 'Vous vous en occupez' : `${alert.handledByName} s'en occupe`}
            {alert.handledAt ? ` · depuis ${timeAgo(alert.handledAt)}` : ''}
          </AppText>
        ) : (
          <AppText>Personne n'a encore signalé s'en occuper.</AppText>
        )}
        {!handledByMe && (
          <Button
            label="Je m'en occupe"
            variant="ghost"
            loading={busy === 'handle'}
            disabled={busy !== null}
            onPress={() => { void act('handle'); }}
          />
        )}
      </View>

      {error ? <AppText variant="small" color={colors.danger}>{error}</AppText> : null}
      <Button
        label="Tout va bien, clôturer l'urgence"
        variant="success"
        loading={busy === 'resolve'}
        disabled={busy !== null}
        onPress={() => confirmDestructiveAction(
          'Clôturer cette urgence ?',
          `Confirmez uniquement après avoir eu ${name} ou les secours au téléphone.`,
          () => { void act('resolve'); },
          'Clôturer l’urgence',
        )}
      />
      <View style={styles.reassurance}>
        <CircleCheck size={16} color={colors.ok} />
        <AppText variant="small" color={colors.inkSoft}>
          Clôturez seulement quand vous avez eu {name} ou les secours au téléphone.
        </AppText>
      </View>
    </Card>
  );
}

function EmergencyAction({ icon, label, background, foreground, disabled, onPress }: {
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly background: string;
  readonly foreground: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: background, borderColor: colors.line, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      {icon}
      <AppText color={foreground} style={styles.actionLabel} numberOfLines={2}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, gap: spacing.md },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: 14 },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontSize: 17, fontWeight: '700' },
  mapCard: { alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.md, padding: 18 },
  mapPin: { alignItems: 'center', gap: 2 },
  mapTitle: { fontWeight: '600', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: {
    flexBasis: '47%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.button,
  },
  actionLabel: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  coordination: { gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: 14 },
  reassurance: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
});
