import React, { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Images } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Input } from '../../components/ui';
import { familyPhotosApi } from '../../api/endpoints';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';

/** Demande l'autorisation caméra uniquement lorsque le proche choisit de prendre une photo. */
async function openCamera() {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(permission.canAskAgain
        ? 'Autorisez l’accès à l’appareil photo pour prendre une photo.'
        : 'Autorisez l’accès à l’appareil photo dans les réglages du téléphone.');
    }
  }

  return ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });
}

async function openPhotoLibrary() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Autorisez l’accès aux photos pour choisir une image.');
  }

  return ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });
}

interface Props {
  readonly seniorId: string;
  readonly onUploaded: () => Promise<void>;
}

/** La date est affichée en français et convertie en ISO uniquement à l'envoi. */
function parseFrenchDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText); const month = Number(monthText); const year = Number(yearText);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${yearText}-${monthText}-${dayText}`;
}

export function FamilyPhotoComposer({ seniorId, onUploaded }: Props) {
  const { colors } = useAppearance();
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [caption, setCaption] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [isSurprise, setIsSurprise] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const upload = useAsyncAction(async () => {
    if (!asset) throw new Error('Choisissez une photo avant de l’envoyer.');
    const parsedMemoryDate = memoryDate.trim() ? parseFrenchDate(memoryDate) : null;
    if (memoryDate.trim() && !parsedMemoryDate) throw new Error('Saisissez une date valide au format JJ/MM/AAAA.');

    const fields: Record<string, string> = {};
    if (caption.trim()) fields.caption = caption.trim();
    if (parsedMemoryDate) fields.memoryDate = parsedMemoryDate;
    if (isSurprise) fields.surpriseDate = new Date().toISOString().slice(0, 10);

    await familyPhotosApi.upload(
      seniorId,
      {
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
        blob: asset.file,
      },
      fields,
    );
    setSent(true);
    setAsset(null);
    setCaption('');
    setMemoryDate('');
    setIsSurprise(false);
    await onUploaded();
  });

  const pickPhoto = async (source: 'camera' | 'library') => {
    setSelectionError(null);
    setSent(false);
    try {
      const result = source === 'camera' ? await openCamera() : await openPhotoLibrary();
      if (!result.canceled && result.assets[0]) setAsset(result.assets[0]);
    } catch (pickerError: unknown) {
      const fallbackMessage = source === 'camera'
        ? 'Impossible d’ouvrir l’appareil photo. Réessayez.'
        : 'Impossible d’ouvrir la photothèque. Réessayez.';
      setSelectionError(pickerError instanceof Error ? pickerError.message : fallbackMessage);
    }
  };

  return (
    <Card>
      <View style={styles.content}>
        <AppText variant="title">Ajouter une photo</AppText>
        {sent && <AppText color={colors.ok}>Photo envoyée à votre proche.</AppText>}
        {asset && <Image source={{ uri: asset.uri }} resizeMode="cover" style={[styles.preview, { backgroundColor: colors.line }]} />}
        <View style={styles.photoActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Prendre une photo"
            disabled={upload.loading}
            onPress={() => void pickPhoto('camera')}
            style={({ pressed }) => [styles.photoAction, { borderColor: colors.line, backgroundColor: colors.surface }, pressed && styles.pressed, upload.loading && styles.disabled]}
          >
            <Camera size={20} color={colors.primary} /><AppText variant="small" style={{ fontWeight: '600' }}>Prendre</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choisir une photo dans la galerie"
            disabled={upload.loading}
            onPress={() => void pickPhoto('library')}
            style={({ pressed }) => [styles.photoAction, { borderColor: colors.line, backgroundColor: colors.surface }, pressed && styles.pressed, upload.loading && styles.disabled]}
          >
            <Images size={20} color={colors.primary} /><AppText variant="small" style={{ fontWeight: '600' }}>Choisir</AppText>
          </Pressable>
        </View>
        <Input
          label="Petit mot pour votre proche"
          value={caption}
          onChangeText={setCaption}
          placeholder="On pense fort à toi !"
          multiline
          maxLength={500}
          style={styles.captionInput}
          textAlignVertical="top"
        />
        <Input
          label="Date du souvenir (facultative)"
          value={memoryDate}
          onChangeText={setMemoryDate}
          placeholder="JJ/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <View style={styles.switchRow}>
          <AppText style={styles.switchLabel}>Photo surprise du jour</AppText>
          <Switch
            accessibilityLabel="Photo surprise du jour"
            value={isSurprise}
            onValueChange={setIsSurprise}
            trackColor={{ true: colors.primary }}
          />
        </View>
        <ErrorText message={selectionError ?? upload.error} />
        <Button
          label="Envoyer à mon proche"
          onPress={() => upload.run()}
          disabled={!asset}
          loading={upload.loading}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  preview: { width: '100%', height: 220, borderRadius: radius.md },
  photoActions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  photoAction: { flex: 1, minHeight: 52, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.button },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  captionInput: { minHeight: 96, paddingTop: 14 },
  switchRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  switchLabel: { flex: 1 },
});
