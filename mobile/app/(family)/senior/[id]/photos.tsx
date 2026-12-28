import React, { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Square, X } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, ErrorText } from '../../../../src/components/ui';
import { EmptyCard, ErrorCard, FormSheet, LoadingCard, QuietDeleteButton } from '../../../../src/features/family/FamilyUi';
import { radius } from '../../../../src/theme';
import { familyPhotosApi } from '../../../../src/api/endpoints';
import { FamilyPhoto } from '../../../../src/types';
import { FamilyPhotoGridTile } from '../../../../src/features/photos/PhotoGridTile';
import { PhotoImage } from '../../../../src/features/photos/PhotoImage';
import { FamilyPhotoComposer } from '../../../../src/features/photos/FamilyPhotoComposer';
import { useRealtime } from '../../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../../src/api/events';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { useAuth } from '../../../../src/context/AuthContext';
import { planAtLeast } from '../../../../src/subscription/plans';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { confirmDestructiveAction } from '../../../../src/utils/confirmDestructiveAction';

function getGridColumns(width: number): number {
  if (width >= 900) return 5;
  if (width >= 600) return 4;
  return 3;
}

export default function FamilyPhotosScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const { user } = useAuth();
  // L'envoi photo exige une formule payante ; le serveur le refuse déjà, le bouton ne s'affiche pas.
  const canDaily = planAtLeast(user, 'FAMILLE');
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [photos, setPhotos] = useState<FamilyPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (clearError = true) => {
    try {
      const loadedPhotos = await familyPhotosApi.listForFamily(id);
      setPhotos(loadedPhotos);
      setSelectedPhotoIds((current) => new Set([...current].filter((photoId) => loadedPhotos.some((photo) => photo.id === photoId))));
      setSelectedPhotoId((current) => loadedPhotos.some((photo) => photo.id === current) ? current : null);
      if (clearError) setError(null);
      setLoaded(true);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({
    [RealtimeEvents.PHOTO_CREATED]: () => { void load(); },
    [RealtimeEvents.PHOTO_REACTION_UPDATED]: () => { void load(); },
    [RealtimeEvents.PHOTO_DELETED]: () => { void load(); },
  });

  const columns = getGridColumns(width);
  const tileSize = Math.floor((width - 40 - 8 * (columns - 1)) / columns);
  const selectedPhoto = photos.find((photo) => photo.id === selectedPhotoId) ?? null;
  const allPhotosSelected = photos.length > 0 && selectedPhotoIds.size === photos.length;

  const toggleSelectionMode = () => {
    setSelectionMode((current) => !current);
    setSelectedPhotoIds(new Set());
  };

  const togglePhotoSelection = (photoId: string) => {
    setSelectedPhotoIds((current) => {
      const next = new Set(current);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedPhotoIds(allPhotosSelected ? new Set() : new Set(photos.map((photo) => photo.id)));
  };

  const deletePhotos = async (photoIds: string[]) => {
    if (photoIds.length === 0 || deleting) return;
    setDeleting(true);
    try {
      const result = await familyPhotosApi.deleteForFamily(id, photoIds);
      const deletedIds = new Set(result.deletedPhotoIds);
      setPhotos((current) => current.filter((photo) => !deletedIds.has(photo.id)));
      setSelectedPhotoIds((current) => new Set([...current].filter((photoId) => !deletedIds.has(photoId))));
      setSelectedPhotoId((current) => current && deletedIds.has(current) ? null : current);
      setSelectionMode(false);
      setError(null);
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
      await load(false);
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = (photoIds: string[]) => {
    const multiple = photoIds.length > 1;
    const title = multiple ? `Supprimer ces ${photoIds.length} photos ?` : 'Supprimer cette photo ?';
    const message = multiple
      ? 'Ces photos seront supprimées définitivement de l’album.'
      : 'Cette photo sera supprimée définitivement de l’album.';
    const confirm = () => { void deletePhotos(photoIds); };

    confirmDestructiveAction(title, message, confirm);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <FlatList
        key={`family-photo-grid-${columns}`}
        data={photos}
        keyExtractor={(photo) => photo.id}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        ItemSeparatorComponent={GridRowSeparator}
        renderItem={({ item }) => (
          <FamilyPhotoGridTile
            photo={item}
            size={tileSize}
            selectionMode={selectionMode}
            selected={selectedPhotoIds.has(item.id)}
            onOpen={() => setSelectedPhotoId(item.id)}
            onToggleSelection={() => togglePhotoSelection(item.id)}
          />
        )}
        ListHeaderComponent={(
          <View style={styles.header}>
            <Stack.Screen options={{ title: name ? `Photos de ${name}` : 'Album photo', headerRight: () => null }} />
            <View style={styles.heading}>
              <AppText variant="huge">Album photo</AppText>
              <AppText color={colors.inkSoft}>Les souvenirs partagés avec {name || 'votre proche'}, et ceux qu'il ou elle a aimés.</AppText>
            </View>
            {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}
            {!loaded && <LoadingCard label="Je récupère l'album…" />}
            {canDaily && <Button label="Envoyer une photo" onPress={() => setComposerOpen(true)} />}
            <FormSheet visible={composerOpen} title="Envoyer un souvenir" onClose={() => setComposerOpen(false)}>
              <FamilyPhotoComposer seniorId={id} onUploaded={async () => { setComposerOpen(false); await load(); }} />
            </FormSheet>
            <View style={styles.albumToolbar}>
              <AppText variant="small">{photos.length} {photos.length === 1 ? 'photo' : 'photos'}</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={selectionMode ? 'Annuler la sélection' : 'Sélectionner des photos'}
                onPress={toggleSelectionMode}
                style={({ pressed }) => [styles.selectButton, { borderColor: colors.line, backgroundColor: colors.surface }, pressed && styles.pressed]}
              >
                {selectionMode ? <X size={17} color={colors.ink} /> : <Square size={17} color={colors.ink} />}
                <AppText variant="small" style={styles.selectLabel}>{selectionMode ? 'Annuler' : 'Sélectionner'}</AppText>
              </Pressable>
            </View>
            {selectionMode && photos.length > 0 && (
              <View style={styles.selectionToolbar}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={allPhotosSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
                  disabled={deleting}
                  onPress={toggleSelectAll}
                  style={({ pressed }) => [styles.selectionButton, { borderColor: colors.line, backgroundColor: colors.surface }, pressed && styles.pressed]}
                >
                  <Check size={17} color={colors.primary} />
                  <AppText variant="small" style={styles.selectLabel}>{allPhotosSelected ? 'Tout désélectionner' : 'Tout sélectionner'}</AppText>
                </Pressable>
                <QuietDeleteButton
                  label={`Supprimer (${selectedPhotoIds.size})`}
                  disabled={selectedPhotoIds.size === 0 || deleting}
                  loading={deleting}
                  onPress={() => confirmDelete([...selectedPhotoIds])}
                />
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={loaded ? (<EmptyCard title="Pas encore de souvenir" detail="Envoyez la première photo, elle apparaîtra sur l'écran de votre proche." />) : undefined}
        contentContainerStyle={styles.content}
        initialNumToRender={columns * 4}
        maxToRenderPerBatch={columns * 4}
        windowSize={7}
      />

      <Modal visible={selectedPhoto !== null} animationType="fade" onRequestClose={() => setSelectedPhotoId(null)}>
        <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.modal, { backgroundColor: colors.bg }]}>
          <View style={[styles.modalHeader, { paddingTop: Math.max(insets.top + 8, 16) }]}>
            <AppText variant="title">Photo</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fermer la photo"
              onPress={() => setSelectedPhotoId(null)}
              style={[styles.closeButton, { backgroundColor: colors.surface }]}
            >
              <X size={22} color={colors.ink} />
            </Pressable>
          </View>
          {selectedPhoto && (
            <ScrollView contentContainerStyle={styles.photoDetails}>
              <View style={[styles.detailImage, { backgroundColor: colors.line }]}>
                <PhotoImage
                  photoId={selectedPhoto.id}
                  label={selectedPhoto.caption || `Photo envoyée par ${selectedPhoto.senderName}`}
                  height={Math.min(width - 40, 480)}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.detailCopy}>
                <AppText variant="title">Envoyée par {selectedPhoto.senderName}</AppText>
                <AppText variant="small">{new Date(selectedPhoto.createdAt).toLocaleDateString('fr-FR')}</AppText>
                {!!selectedPhoto.caption && <AppText>{selectedPhoto.caption}</AppText>}
                {!!selectedPhoto.memoryDate && <AppText variant="small">Souvenir du {selectedPhoto.memoryDate}</AppText>}
                {!!selectedPhoto.surpriseDate && <AppText variant="small">Photo surprise</AppText>}
                {!!selectedPhoto.likedAt && <AppText variant="small">Votre proche a aimé cette photo</AppText>}
              </View>
              <ErrorText message={error} />
              <QuietDeleteButton
                label="Supprimer cette photo"
                loading={deleting}
                onPress={() => confirmDelete([selectedPhoto.id])}
              />
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function GridRowSeparator() {
  return <View style={styles.rowSeparator} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 96, gap: 8, flexGrow: 1 },
  header: { gap: 14, paddingBottom: 8 },
  heading: { gap: 4 },
  albumToolbar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.button },
  selectLabel: { fontWeight: '600' },
  selectionToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectionButton: { minHeight: 48, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8, borderWidth: 1, borderRadius: radius.button },
  gridRow: { gap: 8 },
  rowSeparator: { height: 8 },
  pressed: { opacity: 0.72 },
  modal: { flex: 1 },
  modalHeader: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  closeButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  photoDetails: { padding: 20, gap: 16 },
  detailImage: { overflow: 'hidden', borderRadius: radius.button },
  detailCopy: { gap: 6 },
});
