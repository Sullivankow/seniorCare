import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { getRecordingPermissionsAsync } from 'expo-audio';
import { AppText, Button, Card } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { spacing } from '../../theme';

type PermissionState = 'granted' | 'denied' | 'blocked' | 'not-requested' | 'unavailable';
type PermissionId = 'camera' | 'photos' | 'microphone' | 'location';
interface PermissionItem { id: PermissionId; title: string; description: string; state: PermissionState }
type Role = 'FAMILY' | 'SENIOR';

const STATUS_LABEL: Record<PermissionState, string> = {
  granted: 'Autorisée', denied: 'Refusée', blocked: 'Désactivée dans les réglages',
  'not-requested': 'Pas encore demandée', unavailable: 'État indisponible',
};

async function readPermission(id: PermissionId): Promise<PermissionState> {
  try {
    const permission = id === 'camera' ? await ImagePicker.getCameraPermissionsAsync()
      : id === 'photos' ? await ImagePicker.getMediaLibraryPermissionsAsync()
        : id === 'microphone' ? await getRecordingPermissionsAsync()
          : await Location.getForegroundPermissionsAsync();
    if (permission.granted) return 'granted';
    if (permission.status === 'undetermined') return 'not-requested';
    return permission.canAskAgain ? 'denied' : 'blocked';
  } catch { return 'unavailable'; }
}

const PERMISSIONS: Record<Role, Omit<PermissionItem, 'state'>[]> = {
  FAMILY: [
    { id: 'camera', title: 'Appareil photo', description: 'Prendre une photo ou scanner une ordonnance.' },
    { id: 'photos', title: 'Photos et photothèque', description: 'Choisir une photo ou un document depuis le téléphone.' },
  ],
  SENIOR: [
    { id: 'photos', title: 'Photos et photothèque', description: 'Choisir votre photo de profil depuis le téléphone.' },
    { id: 'microphone', title: 'Microphone', description: 'Enregistrer un message vocal.' },
    { id: 'location', title: 'Localisation', description: 'Partager votre position uniquement lors d’un SOS.' },
  ],
};

/** Affiche l'état système sans déclencher de demande; les demandes restent liées à l'usage. */
export function DevicePermissionsSection({ role }: { readonly role: Role }) {
  const { colors } = useAppearance();
  const [states, setStates] = useState<Record<PermissionId, PermissionState>>({
    camera: 'unavailable', photos: 'unavailable', microphone: 'unavailable', location: 'unavailable',
  });
  const refresh = useCallback(async () => {
    const results = await Promise.all(PERMISSIONS[role].map(async ({ id }) => [id, await readPermission(id)] as const));
    setStates((current) => ({ ...current, ...Object.fromEntries(results) as Partial<Record<PermissionId, PermissionState>> }));
  }, [role]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => subscription.remove();
  }, [refresh]);

  if (Platform.OS === 'web') return null;
  return (
    <View style={styles.section}>
      <AppText variant="small" color={colors.inkSoft} style={styles.heading}>AUTORISATIONS DE L’APPAREIL</AppText>
      <Card style={styles.card}>
        <AppText variant="small" color={colors.inkSoft}>Elles sont demandées uniquement lorsque vous utilisez la fonction concernée.</AppText>
        {PERMISSIONS[role].map(({ id, title, description }) => {
          const state = states[id];
          return (
            <View key={id} style={[styles.permission, { borderTopColor: colors.line }]}>
              <View style={styles.copy}>
                <AppText style={styles.title}>{title}</AppText>
                <AppText variant="small" color={colors.inkSoft}>{description}</AppText>
                <AppText variant="small" color={state === 'granted' ? colors.ok : colors.inkSoft}>{STATUS_LABEL[state]}</AppText>
              </View>
              {(state === 'denied' || state === 'blocked') && (
                <Button label="Ouvrir les réglages" variant="ghost" size="compact" onPress={() => { void Linking.openSettings().then(refresh).catch(() => undefined); }} />
              )}
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm }, heading: { fontWeight: '700' }, card: { gap: spacing.md },
  permission: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: spacing.sm },
  copy: { gap: spacing.xs }, title: { fontWeight: '700' },
});
