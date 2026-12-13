import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { FileText, Trash2 } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Input, Screen } from '../../../../src/components/ui';
import { prescriptionsApi } from '../../../../src/api/endpoints';
import { Prescription } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { useAsyncAction } from '../../../../src/hooks/useAsyncAction';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { radius, spacing } from '../../../../src/theme';
import { EmptyCard, ErrorCard, FormSheet, LoadingCard } from '../../../../src/features/family/FamilyUi';

type SelectedDocument = { uri: string; name: string; type: string; blob?: Blob };

/** Capture and file selection are kept in this feature component so the route stays focused on data flow. */
export default function PrescriptionsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [documents, setDocuments] = useState<Prescription[]>([]);
  const [selected, setSelected] = useState<SelectedDocument | null>(null);
  const [title, setTitle] = useState('');
  const [renewalText, setRenewalText] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try { setListError(null); setDocuments(await prescriptionsApi.list(id)); }
    catch (error: unknown) { setListError(getErrorMessage(error)); }
    finally { setLoadingList(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  const save = useAsyncAction(async () => {
    if (!selected) throw new Error('Choisissez ou scannez une ordonnance.');
    const renewalDate = renewalText.trim() ? parseFrenchDate(renewalText) : null;
    if (renewalText.trim() && !renewalDate) throw new Error('Saisissez une date de renouvellement valide au format JJ/MM/AAAA.');
    await prescriptionsApi.upload(id, selected, title.trim() || selected.name.replace(/\.[^.]+$/, ''), renewalDate);
    setSelected(null);
    setTitle('');
    setRenewalText('');
    setFormOpen(false);
    await load();
  });

  const chooseFile = async () => {
    setListError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      setSelected({ uri: file.uri, name: file.name, type: file.mimeType || mimeFromName(file.name), blob: file.file });
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch { setListError('Impossible d’ouvrir les fichiers du téléphone. Réessayez.'); }
  };

  const scanPage = async () => {
    setListError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) throw new Error('Autorisez l’accès à l’appareil photo dans les réglages du téléphone.');
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.85 });
      if (result.canceled || !result.assets[0]) return;
      const image = result.assets[0];
      setSelected({ uri: image.uri, name: image.fileName || `ordonnance-${Date.now()}.jpg`, type: image.mimeType || 'image/jpeg', blob: image.file });
      setTitle('Ordonnance');
    } catch (error: unknown) { setListError(error instanceof Error ? error.message : 'Impossible d’ouvrir l’appareil photo.'); }
  };

  const remove = (document: Prescription) => Alert.alert('Supprimer cette ordonnance ?', 'Le fichier sera supprimé du dossier partagé.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { void (async () => { try { await prescriptionsApi.delete(id, document.id); await load(); } catch (error: unknown) { setListError(getErrorMessage(error)); } })(); } },
  ]);

  const openDocument = async (document: Prescription) => {
    setListError(null);
    setOpeningId(document.id);
    try {
      // The API checks the JWT and family/senior link before returning any document bytes.
      const bytes = await prescriptionsApi.download(id, document.id);
      const extension = fileExtension(document.mimeType);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([bytes], { type: document.mimeType }));
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        const localFile = new File(Paths.cache, `seniorcare-prescription-${document.id}.${extension}`);
        await localFile.write(bytes);
        await File.preview(localFile, { title: document.title, mimeType: document.mimeType });
      }
    } catch (error: unknown) {
      setListError(getErrorMessage(error));
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: name ? `Ordonnances de ${name}` : 'Ordonnances', headerRight: () => null }} />
      <View style={styles.heading}>
        <AppText variant="huge">Ordonnances</AppText>
        <AppText color={colors.inkSoft}>Le coffre partagé de {name || 'votre proche'} : scannez ou importez, notez le renouvellement.</AppText>
      </View>
      <Button label="Ajouter une ordonnance" onPress={() => setFormOpen(true)} />
      <FormSheet visible={formOpen} title="Ajouter une ordonnance" onClose={() => setFormOpen(false)}>
      <Card>
        <View style={styles.actions}>
          <Button label="Scanner avec l’appareil photo" onPress={() => void scanPage()} variant="ghost" />
          <Button label="Importer depuis les fichiers" onPress={() => void chooseFile()} variant="ghost" />
        </View>
        {selected && (
          <View style={styles.selected}>
            {selected.type.startsWith('image/') ? <Image source={{ uri: selected.uri }} style={[styles.preview, { backgroundColor: colors.line }]} resizeMode="cover" /> : <FileText size={36} color={colors.primary} />}
            <AppText numberOfLines={1}>{selected.name}</AppText>
            <Input label="Nom dans le dossier" value={title} onChangeText={setTitle} maxLength={180} />
            <Input label="Renouvellement prévu (JJ/MM/AAAA, facultatif)" value={renewalText} onChangeText={setRenewalText} placeholder="12/01/2027" keyboardType="numbers-and-punctuation" maxLength={10} />
            <Button label="Enregistrer l’ordonnance" onPress={() => void save.run()} loading={save.loading} />
          </View>
        )}
        <ErrorText message={save.error ?? listError} />
      </Card>
      </FormSheet>

      <AppText variant="title" style={styles.sectionHeading}>Documents enregistrés</AppText>
      {loadingList ? <LoadingCard label="Je récupère le coffre d’ordonnances…" /> : documents.length === 0 ? (
        <EmptyCard title="Coffre vide pour l’instant" detail="Scannez la première ordonnance, elle sera retrouvable par toute la famille reliée." />
      ) : documents.map((document) => (
        <Card key={document.id} style={styles.documentCard}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Visionner ${document.title}`} accessibilityState={{ disabled: openingId !== null }} disabled={openingId !== null} onPress={() => void openDocument(document)} style={styles.openDocument}>
            <View style={[styles.documentIcon, { backgroundColor: colors.accentTealSoft }]}><FileText size={22} color={colors.primary} /></View>
            <View style={styles.documentInfo}>
              <AppText style={styles.documentTitle} numberOfLines={2}>{document.title}</AppText>
              <AppText variant="small" color={colors.inkSoft}>{openingId === document.id ? 'Ouverture…' : `${document.mimeType === 'application/pdf' ? 'PDF' : 'Image'} · ${formatDate(document.createdAt)} · ${formatSize(document.fileSizeBytes)}${document.renewalDate ? ` · renouvellement le ${formatRenewal(document.renewalDate)}` : ''}`}</AppText>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${document.title}`} onPress={() => remove(document)} style={styles.deleteButton}>
            <Trash2 size={19} color={colors.inkSoft} />
          </Pressable>
        </Card>
      ))}
      {!loadingList && listError && <ErrorCard message={listError} onRetry={() => { void load(); }} />}
    </Screen>
  );
}

function parseFrenchDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, d, m, y] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1 || date.getDate() !== Number(d)) return null;
  return `${y}-${m}-${d}`;
}
function formatRenewal(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
function mimeFromName(name: string) { return name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'; }
function fileExtension(mimeType: string) { return mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'; }
function formatDate(value: string) { return new Date(value).toLocaleDateString('fr-FR'); }
function formatSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} Ko` : `${(bytes / (1024 * 1024)).toFixed(1)} Mo`; }

const styles = StyleSheet.create({
  heading: { gap: 4 },
  actions: { gap: spacing.sm },
  selected: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  preview: { width: '100%', height: 190, borderRadius: radius.md },
  sectionHeading: { marginTop: spacing.md },
  deleteButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  documentCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  openDocument: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  documentIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.icon },
  documentInfo: { flex: 1, gap: 3 },
  documentTitle: { fontWeight: '700' },
});
