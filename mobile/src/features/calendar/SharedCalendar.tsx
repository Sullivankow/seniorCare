import React, { useCallback, useState } from 'react';
import { Alert, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Screen } from '../../components/ui';
import { familyApi, seniorCalendarApi, DailyItemInput } from '../../api/endpoints';
import { DailyItem } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { useRealtime } from '../../hooks/useRealtime';
import { RealtimeEvents } from '../../api/events';
import { getErrorMessage } from '../../utils/errorMessage';
import { spacing } from '../../theme';
import { CalendarEventCard } from './CalendarEventCard';
import { CalendarEventForm } from './CalendarEventForm';
import { isSameCalendarDay } from './calendarDate';
import { SwipeToDelete } from '../family/SwipeToDelete';

type CalendarActor = 'family' | 'senior';

interface Props {
  readonly seniorId: string;
  readonly seniorName?: string;
  readonly actor: CalendarActor;
}

export function SharedCalendar({ seniorId, seniorName, actor }: Props) {
  const { colors } = useAppearance();
  const [items, setItems] = useState<DailyItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<DailyItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextItems = actor === 'family' ? await familyApi.dailyItems(seniorId) : await seniorCalendarApi.list();
      setItems(nextItems);
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [actor, seniorId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({
    [RealtimeEvents.DAILY_ITEM_UPDATED]: (payload) => {
      if (payload.seniorId === seniorId) void load();
    },
  });

  const today = new Date();
  const todayItems = items.filter((item) => isSameCalendarDay(new Date(item.scheduledAt), today));
  const upcomingItems = items.filter((item) => !isSameCalendarDay(new Date(item.scheduledAt), today));

  const closeForm = () => {
    setFormVisible(false);
    setEditingItem(null);
    setError(null);
  };

  const saveItem = async (data: DailyItemInput) => {
    setSaving(true);
    setError(null);
    try {
      let savedItem: DailyItem;
      if (editingItem) {
        // Type remains fixed when editing so a completed task cannot accidentally become an appointment.
        const { type: _type, ...changes } = data;
        savedItem = actor === 'family'
          ? await familyApi.updateCalendarItem(seniorId, editingItem.id, changes)
          : await seniorCalendarApi.update(editingItem.id, changes);
      } else if (actor === 'family') {
        savedItem = await familyApi.createCalendarItem(seniorId, data);
      } else {
        savedItem = await seniorCalendarApi.create(data);
      }
      setItems((current) => [...current.filter((item) => item.id !== savedItem.id), savedItem]
        .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt)));
      closeForm();
    } catch (saveError: unknown) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = async (item: DailyItem) => {
    try {
      const updated = actor === 'family'
        ? await familyApi.updateCalendarItem(seniorId, item.id, { completed: !item.completed })
        : await seniorCalendarApi.update(item.id, { completed: !item.completed });
      setItems((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setError(null);
    } catch (updateError: unknown) {
      setError(getErrorMessage(updateError));
    }
  };

  const deleteItem = async (item: DailyItem) => {
    try {
      if (actor === 'family') await familyApi.deleteCalendarItem(seniorId, item.id);
      else await seniorCalendarApi.delete(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setError(null);
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
    }
  };

  const confirmDelete = (item: DailyItem) => {
    const message = `Supprimer « ${item.title} » de l’agenda partagé ?`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) void deleteItem(item);
      return;
    }
    Alert.alert('Supprimer cet élément ?', item.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => { void deleteItem(item); } },
    ]);
  };

  const canManage = (item: DailyItem) => actor === 'family' || item.createdBy === seniorId;
  const renderItem = (item: DailyItem) => {
    const card = (
      <CalendarEventCard
        key={item.id}
        item={item}
        canManage={canManage(item)}
        onToggle={toggleTask}
        onEdit={(selected) => { setEditingItem(selected); setFormVisible(true); }}
      />
    );
    return canManage(item) ? (
      <SwipeToDelete
        key={item.id}
        disabled={saving}
        accessibilityLabel={`Supprimer ${item.title}`}
        onDelete={() => confirmDelete(item)}
      >
        {card}
      </SwipeToDelete>
    ) : card;
  };

  return (
    <Screen
      reserveTabBarSpace={actor === 'senior'}
      refreshControl={actor === 'senior' ? <RefreshControl refreshing={refreshing} onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }} /> : undefined}
    >
      {actor === 'senior' ? <AppText variant="small" color={colors.seniorOk} style={styles.eyebrow}>AGENDA PARTAGÉ</AppText> : null}
      <AppText variant={actor === 'senior' ? 'huge' : 'title'}>{actor === 'senior' ? 'Mon agenda' : `Planning${seniorName ? ` de ${seniorName}` : ''}`}</AppText>
      <AppText color={colors.inkSoft}>{actor === 'senior'
        ? 'Vos rendez-vous et tâches, partagés avec vos proches.'
        : 'Les changements apparaissent aussi dans l’agenda de votre proche.'}</AppText>

      {formVisible ? (
        <CalendarEventForm key={editingItem?.id ?? 'new-calendar-item'} initialItem={editingItem} saving={saving} onSave={saveItem} onCancel={closeForm} />
      ) : (
        <Button label="Ajouter au calendrier" onPress={() => { setEditingItem(null); setFormVisible(true); }} />
      )}

      <ErrorText message={error} />
      <AppText variant="title" style={styles.heading}>Aujourd’hui</AppText>
      {todayItems.length > 0 ? todayItems.map(renderItem) : (
        <Card style={styles.emptyCard}>
          <CalendarDays size={25} color={colors.primary} />
          <AppText color={colors.inkSoft}>Rien de prévu aujourd’hui.</AppText>
        </Card>
      )}

      <AppText variant="title" style={styles.heading}>À venir</AppText>
      {upcomingItems.length > 0 ? upcomingItems.map(renderItem) : (
        <AppText variant="small" color={colors.inkSoft}>{loading ? 'Chargement de l’agenda…' : 'Aucun autre événement dans les 30 prochains jours.'}</AppText>
      )}
      {actor === 'senior' && <AppText variant="small" color={colors.inkSoft} style={styles.footer}>Les rendez-vous et tâches ajoutés ici sont visibles par les proches liés à votre compte.</AppText>}
      {formVisible && <View style={styles.bottomPad} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
  heading: { marginTop: spacing.sm },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footer: { marginTop: spacing.sm },
  bottomPad: { height: spacing.lg },
});
