import React, { useCallback, useState } from 'react';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Alert as NativeAlert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, Check, Circle, Clock3, Trash2 } from 'lucide-react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, ErrorText, Input, Screen } from '../../../../src/components/ui';
import { familyApi } from '../../../../src/api/endpoints';
import { DailyItem, DailyItemType } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { useRealtime } from '../../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../../src/api/events';
import { formatDateTime } from '../../../../src/utils/time';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { spacing } from '../../../../src/theme';

type PickerMode = 'date' | 'time';

function formatFrenchDate(date: Date) {
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

/** Convertit la saisie française en date locale; l'API reçoit ensuite un ISO avec fuseau. */
function parseFrenchDateTime(dateText: string, timeText: string) {
    const dateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateText.trim());
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeText.trim());
    if (!dateMatch || !timeMatch) return null;
    const [, dayText, monthText, yearText] = dateMatch;
    const [, hourText, minuteText] = timeMatch;
    const day = Number(dayText); const month = Number(monthText); const year = Number(yearText);
    const hour = Number(hourText); const minute = Number(minuteText);
    const date = new Date(year, month - 1, day, hour, minute);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day
        || date.getHours() !== hour || date.getMinutes() !== minute) return null;
    return date;
}

function isSameDay(left: Date, right: Date) {
    return left.getFullYear() === right.getFullYear()
        && left.getMonth() === right.getMonth()
        && left.getDate() === right.getDate();
}

/** Affiche le même retour de succès sur le web et les applications natives. */
function showSuccess(title: string, message: string) {
    if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
        return;
    }
    NativeAlert.alert(title, message);
}

export default function SeniorDayPlanScreen() {
    const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
    const { colors } = useAppearance();
    const [items, setItems] = useState<DailyItem[]>([]);
    const [type, setType] = useState<DailyItemType>('TASK');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [scheduledAt, setScheduledAt] = useState(() => new Date(Date.now() + 60 * 60 * 1000));
    const [dateText, setDateText] = useState(() => formatFrenchDate(scheduledAt));
    const [timeText, setTimeText] = useState(() => scheduledAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            setItems(await familyApi.dailyItems(id));
            setError(null);
        } catch (loadError: unknown) {
            setError(getErrorMessage(loadError));
        }
    }, [id]);

    useFocusEffect(useCallback(() => { void load(); }, [load]));
    useRealtime({
        [RealtimeEvents.DAILY_ITEM_UPDATED]: (payload) => {
            if (payload.seniorId === id) void load();
        },
    });

    const onDateTimeChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
        if (event.type === 'dismissed') {
            setPickerMode(null);
            return;
        }
        if (selectedDate && pickerMode) {
            const next = new Date(scheduledAt);
            if (pickerMode === 'date') {
                next.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
            } else {
                next.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
            }
            setScheduledAt(next);
            setDateText(formatFrenchDate(next));
            setTimeText(next.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
        }
        if (Platform.OS === 'android') setPickerMode(null);
    };

    const createItem = async () => {
        const dateToSave = Platform.OS === 'web' ? parseFrenchDateTime(dateText, timeText) : scheduledAt;
        if (!title.trim() || !dateToSave) {
            setError('Saisissez un titre et une date/heure valides.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const createdItem = await familyApi.createDailyItem(id, {
                type,
                title: title.trim(),
                description: description.trim() || undefined,
                scheduledAt: dateToSave.toISOString(),
            });
            setTitle('');
            setDescription('');
            await load();
            showSuccess(
                type === 'TASK' ? 'Tâche ajoutée' : 'Rendez-vous ajouté',
                `« ${createdItem.title} » a bien été ajouté au planning.`,
            );
        } catch (saveError: unknown) {
            setError(getErrorMessage(saveError));
        } finally {
            setSaving(false);
        }
    };

    const toggleTask = async (item: DailyItem) => {
        try {
            await familyApi.updateDailyItem(id, item.id, !item.completed);
            await load();
        } catch (updateError: unknown) {
            setError(getErrorMessage(updateError));
        }
    };

    const deleteItem = async (item: DailyItem) => {
        try {
            await familyApi.deleteDailyItem(id, item.id);
            setItems((current) => current.filter(({ id: itemId }) => itemId !== item.id));
            showSuccess(
                item.type === 'TASK' ? 'Tâche supprimée' : 'Rendez-vous supprimé',
                `« ${item.title} » a bien été supprimé du planning.`,
            );
        } catch (deleteError: unknown) {
            setError(getErrorMessage(deleteError));
        }
    };

    const confirmDelete = (item: DailyItem) => {
        if (Platform.OS === 'web') {
            if (typeof window !== 'undefined' && window.confirm(`Supprimer « ${item.title} » ?`)) void deleteItem(item);
            return;
        }
        NativeAlert.alert('Supprimer cet élément ?', item.title, [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: () => { void deleteItem(item); } },
        ]);
    };

    const today = new Date();
    const todayTasks = items.filter((item) => item.type === 'TASK' && isSameDay(new Date(item.scheduledAt), today));
    const todayAppointments = items.filter((item) => item.type === 'APPOINTMENT' && isSameDay(new Date(item.scheduledAt), today));
    const appointments = items.filter((item) => item.type === 'APPOINTMENT');
    const otherTasks = items.filter((item) => item.type === 'TASK' && !isSameDay(new Date(item.scheduledAt), today));

    return (
        <Screen>
            <Stack.Screen options={{ title: name ? `Planning de ${name}` : 'Planning', headerRight: () => null }} />
            <AppText variant="title">Ajouter au planning</AppText>

            <View style={[styles.segment, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                {(['TASK', 'APPOINTMENT'] as const).map((value) => {
                    const selected = type === value;
                    return (
                        <Pressable
                            key={value}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => setType(value)}
                            style={[styles.segmentOption, selected && { backgroundColor: colors.primary }]}
                        >
                            <AppText variant="small" color={selected ? colors.white : colors.ink} style={styles.segmentText}>
                                {value === 'TASK' ? 'Tâche' : 'Rendez-vous'}
                            </AppText>
                        </Pressable>
                    );
                })}
            </View>

            <Input label="Titre" value={title} onChangeText={setTitle} maxLength={120} placeholder="Ex. Appeler le médecin" />
            <Input label="Détail (facultatif)" value={description} onChangeText={setDescription} maxLength={500} placeholder="Adresse, consigne ou information utile" />

            {Platform.OS === 'web' ? (
                <View style={styles.dateActions}>
                    <View style={styles.webDateInput}>
                        <Input label="Date (JJ/MM/AAAA)" value={dateText} onChangeText={(value) => {
                            setDateText(value);
                            const parsed = parseFrenchDateTime(value, timeText);
                            if (parsed) setScheduledAt(parsed);
                        }} placeholder="07/12/2026" keyboardType="numbers-and-punctuation" maxLength={10} />
                    </View>
                    <View style={styles.webDateInput}>
                        <Input label="Heure (HH:mm)" value={timeText} onChangeText={(value) => {
                            setTimeText(value);
                            const parsed = parseFrenchDateTime(dateText, value);
                            if (parsed) setScheduledAt(parsed);
                        }} placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} />
                    </View>
                </View>
            ) : (
                <View style={styles.dateActions}>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => setPickerMode('date')}
                        style={[styles.dateButton, { borderColor: colors.line, backgroundColor: colors.surface }]}
                    >
                        <CalendarDays size={18} color={colors.primary} />
                        <AppText variant="small">{scheduledAt.toLocaleDateString('fr-FR')}</AppText>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => setPickerMode('time')}
                        style={[styles.dateButton, { borderColor: colors.line, backgroundColor: colors.surface }]}
                    >
                        <Clock3 size={18} color={colors.primary} />
                        <AppText variant="small">{scheduledAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</AppText>
                    </Pressable>
                </View>
            )}

            <ErrorText message={error} />
            <Button label="Ajouter au planning" onPress={() => { void createItem(); }} loading={saving} disabled={!title.trim()} />

            <AppText variant="title" style={styles.listHeading}>Aujourd’hui</AppText>
            {todayTasks.length === 0 && todayAppointments.length === 0 && (
                <AppText variant="small" color={colors.inkSoft}>Aucune tâche ni rendez-vous prévu aujourd’hui.</AppText>
            )}
            {[...todayTasks, ...todayAppointments].map((item) => (
                <DailyItemRow key={item.id} item={item} onToggle={toggleTask} onDelete={confirmDelete} />
            ))}

            <AppText variant="title" style={styles.listHeading}>À venir</AppText>
            {[...otherTasks, ...appointments.filter((item) => !isSameDay(new Date(item.scheduledAt), today))]
                .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt))
                .map((item) => <DailyItemRow key={item.id} item={item} onToggle={toggleTask} onDelete={confirmDelete} />)}
            {items.length === 0 && <AppText variant="small" color={colors.inkSoft}>Votre planning est vide.</AppText>}

            {Platform.OS === 'android' && pickerMode && (
                <DateTimePicker value={scheduledAt} mode={pickerMode} display="default" locale={Platform.OS === 'ios' ? 'fr-FR' : undefined} onChange={onDateTimeChange} />
            )}
            <Modal
                visible={Platform.OS === 'ios' && pickerMode !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setPickerMode(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.pickerDialog, { backgroundColor: colors.surface }]}>
                        <AppText variant="title">{pickerMode === 'date' ? 'Choisir la date' : 'Choisir l’heure'}</AppText>
                        {pickerMode && <DateTimePicker value={scheduledAt} mode={pickerMode} display="spinner" locale="fr-FR" onChange={onDateTimeChange} />}
                        <Button label="Terminé" onPress={() => setPickerMode(null)} />
                    </View>
                </View>
            </Modal>
        </Screen>
    );
}

interface DailyItemRowProps {
    readonly item: DailyItem;
    readonly onToggle: (item: DailyItem) => void;
    readonly onDelete: (item: DailyItem) => void;
}

function DailyItemRow({ item, onToggle, onDelete }: DailyItemRowProps) {
    const { colors } = useAppearance();
    const isTask = item.type === 'TASK';
    return (
        <Card>
            <View style={styles.itemRow}>
                {isTask ? (
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: item.completed }}
                        accessibilityLabel={`${item.completed ? 'Marquer comme à faire' : 'Marquer comme terminée'} : ${item.title}`}
                        onPress={() => onToggle(item)}
                    >
                        {item.completed ? <Check size={21} color={colors.ok} /> : <Circle size={21} color={colors.primary} />}
                    </Pressable>
                ) : <CalendarDays size={21} color={colors.primary} />}
                <View style={styles.itemDetails}>
                    <AppText style={item.completed ? styles.completed : undefined}>{item.title}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{formatDateTime(item.scheduledAt)}</AppText>
                    {item.description ? <AppText variant="small">{item.description}</AppText> : null}
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${item.title}`}
                    onPress={() => onDelete(item)}
                    hitSlop={8}
                >
                    <Trash2 size={20} color={colors.danger} />
                </Pressable>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 8, padding: 3 },
    segmentOption: { flex: 1, minHeight: 40, justifyContent: 'center', borderRadius: 6 },
    segmentText: { textAlign: 'center', fontWeight: '700' },
    dateActions: { flexDirection: 'row', gap: spacing.sm },
    webDateInput: { flex: 1 },
    dateButton: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
    listHeading: { marginTop: spacing.md },
    itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    itemDetails: { flex: 1, gap: spacing.xs },
    completed: { textDecorationLine: 'line-through', color: '#52636C' },
    modalOverlay: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(0,0,0,0.35)' },
    pickerDialog: { borderRadius: 8, padding: spacing.md, gap: spacing.md },
});
