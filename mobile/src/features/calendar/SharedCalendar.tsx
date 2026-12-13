import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Screen } from '../../components/ui';
import { familyApi, seniorCalendarApi, DailyItemInput } from '../../api/endpoints';
import { DailyItem } from '../../types';
import { useAppearance } from '../../context/AppearanceContext';
import { useRealtime } from '../../hooks/useRealtime';
import { RealtimeEvents } from '../../api/events';
import { getErrorMessage } from '../../utils/errorMessage';
import { radius, spacing } from '../../theme';
import { CalendarEventCard } from './CalendarEventCard';
import { CalendarEventForm } from './CalendarEventForm';
import { formatFrenchDate, getCalendarDayKey, isSameCalendarDay } from './calendarDate';
import { SwipeToDelete } from '../family/SwipeToDelete';
import { FormSheet } from '../family/FamilyUi';
import { useAuth } from '../../context/AuthContext';

type CalendarActor = 'family' | 'senior';

interface Props {
  readonly seniorId: string;
  readonly seniorName?: string;
  readonly actor: CalendarActor;
  /** Intégré dans un onglet famille : pas de double titre, espace barre d'onglets réservé. */
  readonly embedded?: boolean;
}

/** Vue unique côté senior et famille : seules les routes API diffèrent selon l'acteur. */
export function SharedCalendar({ seniorId, seniorName, actor, embedded = false }: Props) {
  const { user } = useAuth();
  const [familyView, setFamilyView] = useState<'week' | 'month'>('week');
  const { colors } = useAppearance();
  const [items, setItems] = useState<DailyItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<DailyItem | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const loadRequestId = useRef(0);

  const calendarRange = useMemo(() => {
    const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    // Grille française lundi-dimanche : la requête couvre aussi les jours des mois voisins visibles.
    const gridStart = new Date(monthStart);
    gridStart.setDate(monthStart.getDate() - ((monthStart.getDay() + 6) % 7));
    const gridEnd = new Date(gridStart);
    gridEnd.setDate(gridStart.getDate() + 41);
    gridEnd.setHours(23, 59, 59, 999);
    const days = Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      return date;
    });
    return { from: gridStart, to: gridEnd, days };
  }, [visibleMonth]);

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    try {
      const nextItems = actor === 'family'
        ? await familyApi.dailyItems(seniorId, calendarRange.from, calendarRange.to)
        : await seniorCalendarApi.list(calendarRange.from, calendarRange.to);
      if (requestId === loadRequestId.current) {
        setItems(nextItems);
        setError(null);
      }
    } catch (loadError: unknown) {
      if (requestId === loadRequestId.current) setError(getErrorMessage(loadError));
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [actor, calendarRange, seniorId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({
    [RealtimeEvents.DAILY_ITEM_UPDATED]: (payload) => {
      if (payload.seniorId === seniorId) void load();
    },
  });

  // Un seul parcours des éléments alimente la liste du jour et les marqueurs des 42 cases.
  const itemsByDay = useMemo(() => {
    const grouped = new Map<string, DailyItem[]>();
    items.forEach((item) => {
      const key = getCalendarDayKey(new Date(item.scheduledAt));
      const dayItems = grouped.get(key) ?? [];
      dayItems.push(item);
      grouped.set(key, dayItems);
    });
    return grouped;
  }, [items]);
  const selectedItems = itemsByDay.get(getCalendarDayKey(selectedDate)) ?? [];

  // Côté senior : bandeau semaine plutôt que grille mensuelle, plus facile à lire et à toucher.
  const weekDays = useMemo(() => {
    const monday = new Date(selectedDate);
    monday.setDate(selectedDate.getDate() - ((selectedDate.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }, [selectedDate]);

  const changeWeek = (offset: number) => {
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + offset * 7);
    selectDate(next);
  };

  const changeMonth = (offset: number) => {
    const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1);
    setVisibleMonth(nextMonth);
    setSelectedDate(nextMonth);
  };

  const selectDate = (date: Date) => {
    setSelectedDate(date);
    if (date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear()) {
      setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };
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

  const takeCharge = async (item: DailyItem) => {
    if (!user) return;
    try {
      const updated = await familyApi.updateCalendarItem(seniorId, item.id, { companionName: user.fullName });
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
        onDelete={canManage(item) ? confirmDelete : undefined}
        onTakeCharge={actor === 'family' ? (selected) => { void takeCharge(selected); } : undefined}
        currentUserName={user?.fullName}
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
      reserveTabBarSpace={actor === 'senior' || embedded}
      refreshControl={actor === 'senior' || embedded ? <RefreshControl refreshing={refreshing} onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }} /> : undefined}
    >
      {!embedded && (
        <>
          {actor === 'senior' ? <AppText variant="small" color={colors.primary} style={styles.eyebrow}>AGENDA PARTAGÉ</AppText> : null}
          <AppText variant={actor === 'senior' ? 'huge' : 'title'}>{actor === 'senior' ? 'Mon agenda' : `Agenda${seniorName ? ` de ${seniorName}` : ''}`}</AppText>
          <AppText color={colors.inkSoft}>{actor === 'senior'
            ? 'Vos rendez-vous et tâches, partagés avec vos proches.'
            : 'Les changements apparaissent aussi dans l’agenda de votre proche.'}</AppText>
        </>
      )}

      <Button label={`Ajouter le ${formatFrenchDate(selectedDate)}`} onPress={() => { setEditingItem(null); setFormVisible(true); }} />
      <FormSheet
        visible={formVisible}
        title={editingItem ? 'Modifier l’élément' : 'Ajouter à l’agenda'}
        onClose={closeForm}
      >
        {formVisible && (
          <CalendarEventForm key={editingItem?.id ?? `new-${selectedDate.toDateString()}`} initialItem={editingItem} initialDate={selectedDate} saving={saving} onSave={saveItem} onCancel={closeForm} />
        )}
      </FormSheet>

      <ErrorText message={error} />
      {actor === 'family' && (
        <View style={styles.viewToggle}>
          {([['week', 'Semaine'], ['month', 'Mois']] as const).map(([value, label]) => {
            const active = familyView === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`Vue ${label.toLocaleLowerCase('fr-FR')}`}
                accessibilityState={{ selected: active }}
                onPress={() => setFamilyView(value)}
                style={[styles.viewPill, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.line }]}
              >
                <AppText variant="small" color={active ? colors.white : colors.ink} style={styles.viewPillText}>{label}</AppText>
              </Pressable>
            );
          })}
        </View>
      )}
      {actor === 'senior' || familyView === 'week' ? (
        <Card style={styles.weekCard}>
          <View style={styles.monthHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Semaine précédente" onPress={() => changeWeek(-1)} style={styles.monthArrow}><ChevronLeft size={26} color={colors.primary} /></Pressable>
            <AppText variant="title" style={styles.monthTitle}>{selectedDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Semaine suivante" onPress={() => changeWeek(1)} style={styles.monthArrow}><ChevronRight size={26} color={colors.primary} /></Pressable>
          </View>
          <View style={styles.weekStrip}>
            {weekDays.map((date) => {
              const selected = isSameCalendarDay(date, selectedDate);
              const isToday = isSameCalendarDay(date, new Date());
              const dayItems = itemsByDay.get(getCalendarDayKey(date)) ?? [];
              const weekday = date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
              return (
                <Pressable
                  key={date.toISOString()}
                  accessibilityRole="button"
                  accessibilityLabel={`${date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${dayItems.length} élément(s)`}
                  accessibilityState={{ selected }}
                  onPress={() => selectDate(date)}
                  style={[
                    styles.weekDay,
                    selected && { backgroundColor: colors.primary },
                    isToday && !selected && { borderColor: colors.primary, borderWidth: 1.5 },
                  ]}
                >
                  <AppText variant="small" color={selected ? colors.white : colors.inkSoft} style={styles.weekdayLabel}>{weekday}</AppText>
                  <AppText color={selected ? colors.white : colors.ink} style={styles.weekDayNumber}>{date.getDate()}</AppText>
                  <View style={styles.dots}>{dayItems.slice(0, 3).map((item) => <View key={item.id} style={[styles.dot, { backgroundColor: selected ? colors.white : item.type === 'TASK' ? colors.ok : colors.primary }]} />)}</View>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.calendarLegend}><View style={[styles.dot, { backgroundColor: colors.primary }]} /><AppText variant="small" color={colors.inkSoft}>Rendez-vous</AppText><View style={[styles.dot, { backgroundColor: colors.ok }]} /><AppText variant="small" color={colors.inkSoft}>Tâche</AppText></View>
        </Card>
      ) : (
      <Card style={styles.monthCard}>
        <View style={styles.monthHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mois précédent" onPress={() => changeMonth(-1)} style={styles.monthArrow}><ChevronLeft size={23} color={colors.primary} /></Pressable>
          <AppText variant="title" style={styles.monthTitle}>{visibleMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Mois suivant" onPress={() => changeMonth(1)} style={styles.monthArrow}><ChevronRight size={23} color={colors.primary} /></Pressable>
        </View>
        <View style={styles.weekRow}>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, index) => <AppText key={`${day}-${index}`} variant="small" color={colors.inkSoft} style={styles.weekday}>{day}</AppText>)}</View>
        <View style={styles.daysGrid}>
          {calendarRange.days.map((date) => {
            const inMonth = date.getMonth() === visibleMonth.getMonth();
            const selected = isSameCalendarDay(date, selectedDate);
            const isToday = isSameCalendarDay(date, new Date());
            const dayItems = itemsByDay.get(getCalendarDayKey(date)) ?? [];
            return <Pressable key={date.toISOString()} accessibilityRole="button" accessibilityLabel={`${date.toLocaleDateString('fr-FR')}, ${dayItems.length} élément(s)`} accessibilityState={{ selected }} onPress={() => selectDate(date)} style={[styles.dayCell, selected && { backgroundColor: colors.primary }, isToday && !selected && { borderColor: colors.primary, borderWidth: 1 }]}>
              <AppText variant="small" color={selected ? colors.white : colors.ink} style={[styles.dayNumber, !inMonth && styles.outsideMonth]}>{date.getDate()}</AppText>
              <View style={styles.dots}>{dayItems.slice(0, 3).map((item) => <View key={item.id} style={[styles.dot, { backgroundColor: selected ? colors.white : item.type === 'TASK' ? colors.ok : colors.primary }]} />)}</View>
            </Pressable>;
          })}
        </View>
        <View style={styles.calendarLegend}><View style={[styles.dot, { backgroundColor: colors.primary }]} /><AppText variant="small" color={colors.inkSoft}>Rendez-vous</AppText><View style={[styles.dot, { backgroundColor: colors.ok }]} /><AppText variant="small" color={colors.inkSoft}>Tâche</AppText></View>
      </Card>
      )}

      {actor === 'family' && familyView === 'week' ? (
        <>
          {weekDays.map((date) => {
            const dayItems = itemsByDay.get(getCalendarDayKey(date)) ?? [];
            const isToday = isSameCalendarDay(date, new Date());
            const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
            const label = isToday ? "Aujourd'hui"
              : isSameCalendarDay(date, tomorrow) ? 'Demain'
                : date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <View key={date.toISOString()} style={styles.weekGroup}>
                <AppText variant="title" style={styles.weekGroupTitle}>{label}</AppText>
                {dayItems.length > 0 ? dayItems.map(renderItem) : (
                  <AppText variant="small" color={colors.inkSoft}>
                    {loading ? 'Chargement de l’agenda…' : 'Rien de prévu.'}
                  </AppText>
                )}
              </View>
            );
          })}
        </>
      ) : (
        <>
          <View style={styles.selectedDayHeading}><AppText variant="title" style={styles.heading}>{selectedDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</AppText><Pressable accessibilityRole="button" accessibilityLabel="Ajouter un élément à cette date" onPress={() => { setEditingItem(null); setFormVisible(true); }} style={[styles.addButton, { backgroundColor: colors.primary }]}><Plus size={21} color={colors.white} /></Pressable></View>
          {selectedItems.length > 0 ? selectedItems.map(renderItem) : (
            <Card style={styles.emptyCard}><CalendarDays size={25} color={colors.primary} /><AppText color={colors.inkSoft}>{loading ? 'Chargement de l’agenda…' : 'Rien de prévu ce jour-là. Ajoutez un rendez-vous ou une tâche.'}</AppText></Card>
          )}
        </>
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
  monthCard: { gap: spacing.md },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { textTransform: 'capitalize' },
  monthArrow: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontWeight: '700' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, gap: 3 },
  dayNumber: { fontWeight: '600' },
  outsideMonth: { opacity: 0.55 },
  dots: { flexDirection: 'row', minHeight: 6, gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  calendarLegend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  selectedDayHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addButton: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  weekCard: { gap: spacing.md },
  weekStrip: { flexDirection: 'row', gap: 6 },
  weekDay: { flex: 1, minHeight: 78, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, gap: 2, paddingVertical: 6 },
  weekdayLabel: { fontWeight: '700', textTransform: 'capitalize' },
  weekDayNumber: { fontWeight: '800' },
  footer: { marginTop: spacing.sm },
  viewToggle: { flexDirection: 'row', gap: spacing.sm },
  viewPill: { minHeight: 48, flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill },
  viewPillText: { fontSize: 13.5, fontWeight: '600' },
  weekGroup: { gap: spacing.sm },
  weekGroupTitle: { textTransform: 'capitalize', marginTop: spacing.xs },
  bottomPad: { height: spacing.lg },
});
