import React, { useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { AppText, Button, Card } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { useAuth } from '../../context/AuthContext';
import { familyApi } from '../../api/endpoints';
import { SeniorSummary } from '../../types';
import { radius, shadow, spacing } from '../../theme';
import { firstName, seniorStatus } from './familyStatus';

/** Avatar du proche : photo privée si elle existe, sinon initiales sur fond pastel. */
export function SeniorAvatar({
  seniorId, fullName, profilePhotoUpdatedAt, size = 52,
}: {
  readonly seniorId: string;
  readonly fullName: string;
  readonly profilePhotoUpdatedAt?: string | null;
  readonly size?: number;
}) {
  const { colors } = useAppearance();
  const { token } = useAuth();
  const [failed, setFailed] = useState(false);
  const initials = fullName.trim().split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toLocaleUpperCase('fr-FR');
  if (profilePhotoUpdatedAt && !failed) {
    return (
      <Image
        accessibilityLabel={`Photo de ${fullName}`}
        source={{
          uri: familyApi.seniorPhotoUrl(seniorId, profilePhotoUpdatedAt),
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft }}
      />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <AppText color={colors.primary} style={{ fontSize: size * 0.34, fontWeight: '700' }}>{initials}</AppText>
    </View>
  );
}

/** Pastille de statut dite en mots, jamais la couleur seule. */
export function StatusPill({ summary }: { readonly summary: SeniorSummary }) {
  const { colors } = useAppearance();
  const status = seniorStatus(summary);
  const palette = {
    calm: { fg: colors.ok, bg: colors.okSoft, label: 'Tout va bien' },
    info: { fg: colors.primary, bg: colors.primarySoft, label: 'Information' },
    watch: { fg: colors.warn, bg: colors.warnSoft, label: 'À surveiller' },
    concern: { fg: colors.accentRose, bg: colors.accentRoseSoft, label: 'À appeler' },
    urgent: { fg: colors.danger, bg: colors.dangerSoft, label: 'Urgence' },
  }[status.level];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.fg }]} />
      <AppText variant="small" color={palette.fg} style={styles.pillText}>{palette.label}</AppText>
    </View>
  );
}

/** Sélecteur de proche en chips photo, cible ≥ 48 dp, texte 13,5. */
export function SeniorChips({
  summaries, selectedId, onSelect,
}: {
  readonly summaries: SeniorSummary[];
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
}) {
  const { colors } = useAppearance();
  if (summaries.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {summaries.map((summary) => {
        const selected = summary.senior.id === selectedId;
        const status = seniorStatus(summary);
        const dot = status.level === 'urgent' ? colors.danger
          : status.level === 'calm' ? colors.ok
            : status.level === 'concern' ? colors.accentRose : colors.warn;
        return (
          <Pressable
            key={summary.senior.id}
            accessibilityRole="button"
            accessibilityLabel={`Voir ${summary.senior.fullName}, ${status.title}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(summary.senior.id)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primary : colors.line,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <SeniorAvatar seniorId={summary.senior.id} fullName={summary.senior.fullName} profilePhotoUpdatedAt={summary.senior.profilePhotoUpdatedAt} size={32} />
            <AppText variant="small" color={selected ? colors.primary : colors.ink} style={styles.chipText}>
              {firstName(summary.senior.fullName)}
            </AppText>
            <View style={[styles.dot, { backgroundColor: dot }]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** États rassurants et systématiques : chargement en mots, erreur avec Réessayer, vide doux. */
export function LoadingCard({ label = 'Chargement…' }: { readonly label?: string }) {
  const { colors } = useAppearance();
  return (
    <Card style={styles.stateCard}>
      <ActivityIndicator color={colors.primary} />
      <AppText color={colors.inkSoft}>{label}</AppText>
    </Card>
  );
}

export function ErrorCard({ message, onRetry }: { readonly message: string; readonly onRetry: () => void }) {
  const { colors } = useAppearance();
  return (
    <Card style={styles.stateCard}>
      <AppText variant="title">Quelque chose n'a pas chargé</AppText>
      <AppText color={colors.inkSoft}>{message}</AppText>
      <Button label="Réessayer" variant="ghost" onPress={onRetry} />
    </Card>
  );
}

export function EmptyCard({ title, detail, actionLabel, onAction }: {
  readonly title: string;
  readonly detail: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}) {
  const { colors } = useAppearance();
  return (
    <Card style={styles.stateCard}>
      <AppText variant="title">{title}</AppText>
      <AppText color={colors.inkSoft}>{detail}</AppText>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </Card>
  );
}

/** Feuille modale basse pour les formulaires famille (plutôt que dépliés en haut de liste). */
export function FormSheet({ visible, title, onClose, children }: {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}) {
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View style={styles.sheetHeader}>
            <AppText variant="title" style={styles.sheetTitle}>{title}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fermer le formulaire"
              onPress={onClose}
              style={({ pressed }) => [styles.sheetClose, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.7 : 1 }]}
            >
              <X size={20} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Bouton suppression visible et discret : jamais de rouge plein hors SOS. */
export function QuietDeleteButton({ label, onPress, disabled, loading }: {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
}) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quietDelete,
        { borderColor: colors.line, backgroundColor: colors.surface, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      {loading
        ? <ActivityIndicator color={colors.inkSoft} />
        : <AppText variant="small" color={colors.inkSoft} style={styles.quietDeleteText}>{label}</AppText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 12.5, fontWeight: '600' },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.pill, ...shadow.card },
  chipText: { fontSize: 13.5, fontWeight: '600' },
  stateCard: { alignItems: 'flex-start', gap: spacing.sm },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 25, 24, 0.45)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: spacing.page, paddingTop: spacing.md },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingBottom: spacing.sm },
  sheetTitle: { flex: 1 },
  sheetClose: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill },
  sheetContent: { gap: 14, paddingBottom: spacing.md },
  quietDelete: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderRadius: radius.button },
  quietDeleteText: { fontSize: 13.5, fontWeight: '600' },
});
