import React, { useCallback, useState } from 'react';
import {
  Alert as NativeAlert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Square } from 'lucide-react-native';
import { AppText, Button, Card } from '../../../../src/components/ui';
import { familyApi } from '../../../../src/api/endpoints';
import { CheckIn } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { useRealtime } from '../../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../../src/api/events';
import { EmptyCard, ErrorCard, LoadingCard, QuietDeleteButton } from '../../../../src/features/family/FamilyUi';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { formatDateTime } from '../../../../src/utils/time';
import { radius, spacing } from '../../../../src/theme';

const PAGE_SIZE = 50;

/** Historique paginé des pointages avec suppression individuelle ou groupée. */
export default function SeniorCheckInHistory() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    setLoading(true);
    try {
      const page = await familyApi.checkins(id, 0, PAGE_SIZE);
      setCheckIns(page);
      setOffset(page.length);
      setHasMore(page.length === PAGE_SIZE);
      setSelectedIds(new Set());
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || deleting) return;
    setLoadingMore(true);
    try {
      const page = await familyApi.checkins(id, offset, PAGE_SIZE);
      setCheckIns((current) => {
        const knownIds = new Set(current.map(({ id: checkInId }) => checkInId));
        return [...current, ...page.filter(({ id: checkInId }) => !knownIds.has(checkInId))];
      });
      setOffset((current) => current + page.length);
      setHasMore(page.length === PAGE_SIZE);
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoadingMore(false);
    }
  }, [deleting, hasMore, id, loadingMore, offset]);

  useFocusEffect(useCallback(() => { void loadFirstPage(); }, [loadFirstPage]));
  useRealtime({
    [RealtimeEvents.CHECKIN_CREATED]: () => { void loadFirstPage(); },
    [RealtimeEvents.CHECKIN_DELETED]: () => { void loadFirstPage(); },
  });

  const allSelected = checkIns.length > 0 && selectedIds.size === checkIns.length;
  const toggleSelection = (checkInId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(checkInId)) next.delete(checkInId);
      else next.add(checkInId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(checkIns.map(({ id: checkInId }) => checkInId)));
  };

  const deleteSelected = async (ids: string[]) => {
    if (ids.length === 0 || deleting) return;
    setSelectedIds(new Set(ids));
    setDeleting(true);
    try {
      // Le backend limite chaque suppression groupée à 100 identifiants.
      for (let start = 0; start < ids.length; start += 100) {
        await familyApi.deleteCheckIns(id, ids.slice(start, start + 100));
      }
      setSelectionMode(false);
      await loadFirstPage();
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
      await loadFirstPage();
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = (ids: string[]) => {
    const multiple = ids.length > 1;
    const title = multiple ? `Supprimer ces ${ids.length} pointages ?` : 'Supprimer ce pointage ?';
    const message = multiple
      ? 'Les pointages sélectionnés seront supprimés définitivement.'
      : 'Ce pointage sera supprimé définitivement.';
    const remove = () => { void deleteSelected(ids); };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`${title}\n${message}`)) remove();
      return;
    }
    NativeAlert.alert(title, message, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: remove },
    ]);
  };

  const header = (
    <View style={styles.listHeader}>
      <Stack.Screen options={{ title: name ? `Historique de ${name}` : 'Historique des pointages', headerRight: () => null }} />
      <View style={styles.heading}>
        <AppText variant="huge">Historique</AppText>
        <AppText color={colors.inkSoft}>Pointages de {name || 'votre proche'}, du plus récent au plus ancien.</AppText>
      </View>
      {error && <ErrorCard message={error} onRetry={() => { void loadFirstPage(); }} />}
      {loading && checkIns.length === 0 && <LoadingCard label="Je récupère les pointages…" />}
      {!loading && checkIns.length > 0 && (
        <>
          <View style={styles.toolbar}>
            <AppText variant="small" color={colors.inkSoft}>{checkIns.length} pointage(s) affiché(s)</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectionMode ? 'Annuler la sélection' : 'Sélectionner des pointages'}
              onPress={() => {
                setSelectionMode((current) => !current);
                setSelectedIds(new Set());
              }}
              style={({ pressed }) => [styles.selectButton, { borderColor: colors.line, backgroundColor: colors.surface, opacity: pressed ? 0.72 : 1 }]}
            >
              {selectionMode ? <Check size={17} color={colors.primary} /> : <Square size={17} color={colors.primary} />}
              <AppText variant="small" color={colors.primary}>{selectionMode ? 'Annuler' : 'Sélectionner'}</AppText>
            </Pressable>
          </View>
          {selectionMode && (
            <View style={styles.selectionToolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
                disabled={deleting}
                onPress={toggleSelectAll}
                style={({ pressed }) => [styles.selectButton, { borderColor: colors.line, backgroundColor: colors.surface, opacity: pressed ? 0.72 : 1 }]}
              >
                <Check size={17} color={colors.primary} />
                <AppText variant="small" color={colors.primary}>{allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}</AppText>
              </Pressable>
              <QuietDeleteButton
                label={`Supprimer (${selectedIds.size})`}
                disabled={selectedIds.size === 0 || deleting}
                loading={deleting}
                onPress={() => confirmDelete([...selectedIds])}
              />
            </View>
          )}
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.safe, { backgroundColor: colors.bg }]}>
      <FlatList
        data={checkIns}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const selected = selectedIds.has(item.id);
          const ok = item.status === 'OK';
          return (
            <Card style={[styles.checkInCard, { backgroundColor: ok ? colors.okSoft : colors.warnSoft, borderColor: selected ? colors.primary : colors.line }]}>
              <Pressable
                accessibilityRole={selectionMode ? 'checkbox' : 'text'}
                accessibilityState={selectionMode ? { checked: selected } : undefined}
                accessibilityLabel={`${ok ? 'Tout va bien' : 'Pas très en forme'}, ${formatDateTime(item.createdAt)}${item.note ? `, ${item.note}` : ''}`}
                onPress={selectionMode ? () => toggleSelection(item.id) : undefined}
                style={styles.checkInContent}
              >
                {selectionMode && (selected
                  ? <Check size={20} color={colors.primary} />
                  : <Square size={20} color={colors.inkSoft} />)}
                <View style={styles.checkInText}>
                  <AppText style={styles.checkInTitle}>{ok ? 'Tout va bien' : 'Pas très en forme'}</AppText>
                  <AppText variant="small" color={colors.inkSoft}>{formatDateTime(item.createdAt)}</AppText>
                  {item.note ? <AppText variant="small">« {item.note} »</AppText> : null}
                </View>
              </Pressable>
              {!selectionMode && (
                <QuietDeleteButton
                  label="Supprimer ce pointage"
                  loading={deleting && selectedIds.has(item.id)}
                  disabled={deleting}
                  onPress={() => confirmDelete([item.id])}
                />
              )}
            </Card>
          );
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={!loading ? <EmptyCard title="Aucun pointage" detail="Les prochains pointages apparaîtront ici." /> : undefined}
        ListFooterComponent={hasMore ? (
          <Button label={loadingMore ? 'Chargement…' : 'Charger les plus anciens'} variant="ghost" loading={loadingMore} disabled={loadingMore} onPress={() => { void loadMore(); }} />
        ) : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadFirstPage(); }} tintColor={colors.primary} />}
        contentContainerStyle={styles.content}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.page, paddingBottom: 112, gap: spacing.sm, flexGrow: 1 },
  listHeader: { gap: spacing.md, marginBottom: spacing.sm },
  heading: { gap: 4 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  selectionToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  selectButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.button },
  checkInCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1 },
  checkInContent: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkInText: { flex: 1, gap: 2 },
  checkInTitle: { fontSize: 16, fontWeight: '600' },
});
