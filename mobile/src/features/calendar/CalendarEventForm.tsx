import React, { useState } from 'react';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, Clock3 } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Input } from '../../components/ui';
import { DailyItem, DailyItemType } from '../../types';
import { DailyItemInput } from '../../api/endpoints';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';
import { formatFrenchDate, formatFrenchTime, parseFrenchDateTime } from './calendarDate';

type PickerMode = 'date' | 'time';

interface Props {
  readonly initialItem?: DailyItem | null;
  /** Jour choisi dans le calendrier ; l'heure reste éditable dans le formulaire. */
  readonly initialDate?: Date;
  readonly saving: boolean;
  readonly onSave: (data: DailyItemInput) => Promise<void>;
  readonly onCancel?: () => void;
}

export function CalendarEventForm({ initialItem, initialDate, saving, onSave, onCancel }: Props) {
  const { colors } = useAppearance();
  const eventDate = initialItem ? new Date(initialItem.scheduledAt) : initialDate ? new Date(initialDate) : new Date(Date.now() + 60 * 60 * 1000);
  const initialDuration = initialItem?.endsAt
    ? Math.max(5, Math.round((new Date(initialItem.endsAt).getTime() - eventDate.getTime()) / 60_000))
    : 30;
  const [type, setType] = useState<DailyItemType>(initialItem?.type ?? 'APPOINTMENT');
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [location, setLocation] = useState(initialItem?.location ?? '');
  const [companionName, setCompanionName] = useState(initialItem?.companionName ?? '');
  const [specialistName, setSpecialistName] = useState(initialItem?.specialistName ?? '');
  const [durationMinutes, setDurationMinutes] = useState(initialItem?.endsAt ? String(initialDuration) : '');
  const [scheduledAt, setScheduledAt] = useState(eventDate);
  const [dateText, setDateText] = useState(formatFrenchDate(eventDate));
  const [timeText, setTimeText] = useState(formatFrenchTime(eventDate));
  const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editing = Boolean(initialItem);

  const onDateTimeChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setPickerMode(null);
      return;
    }
    if (selectedDate && pickerMode) {
      const next = new Date(scheduledAt);
      if (pickerMode === 'date') next.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
      else next.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
      setScheduledAt(next);
      setDateText(formatFrenchDate(next));
      setTimeText(formatFrenchTime(next));
    }
    if (Platform.OS === 'android') setPickerMode(null);
  };

  const submit = async () => {
    const start = Platform.OS === 'web' ? parseFrenchDateTime(dateText, timeText) : scheduledAt;
    if (!title.trim() || !start) {
      setError('Saisissez un titre et une date/heure valides.');
      return;
    }
    const duration = durationMinutes.trim() ? Number(durationMinutes) : null;
    if (duration !== null && (!Number.isInteger(duration) || duration < 5 || duration > 720)) {
      setError('La durée doit être comprise entre 5 minutes et 12 heures.');
      return;
    }
    setError(null);
    await onSave({
      type,
      title: title.trim(),
      description: description.trim() || null,
      scheduledAt: start.toISOString(),
      endsAt: duration === null ? null : new Date(start.getTime() + duration * 60_000).toISOString(),
      location: location.trim() || null,
      companionName: type === 'APPOINTMENT' ? companionName.trim() || null : null,
      specialistName: type === 'APPOINTMENT' ? specialistName.trim() || null : null,
    });
  };

  return (
    <Card style={styles.form}>
      <AppText variant="title">{editing ? 'Modifier l’événement' : 'Ajouter à l’agenda'}</AppText>
      <View style={[styles.segment, { borderColor: colors.line, backgroundColor: colors.surface }]}>
        {(['APPOINTMENT', 'TASK'] as const).map((value) => {
          const selected = type === value;
          return (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }} disabled={editing} onPress={() => setType(value)} style={[styles.segmentOption, selected && { backgroundColor: colors.primary }, editing && styles.disabled]}>
              <AppText variant="small" color={selected ? colors.white : colors.ink} style={styles.segmentText}>{value === 'APPOINTMENT' ? 'Rendez-vous' : 'Tâche'}</AppText>
            </Pressable>
          );
        })}
      </View>
      <Input label="Titre" value={title} onChangeText={setTitle} maxLength={120} placeholder={type === 'APPOINTMENT' ? 'Ex. Consultation chez le cardiologue' : 'Ex. Appeler la pharmacie'} />
      <View style={styles.dateFields}>
        {Platform.OS === 'web' ? (
          <>
            <View style={styles.half}><Input label="Date (JJ/MM/AAAA)" value={dateText} onChangeText={(value) => { setDateText(value); const parsed = parseFrenchDateTime(value, timeText); if (parsed) setScheduledAt(parsed); }} placeholder="07/12/2026" keyboardType="numbers-and-punctuation" maxLength={10} /></View>
            <View style={styles.half}><Input label="Heure (HH:mm)" value={timeText} onChangeText={(value) => { setTimeText(value); const parsed = parseFrenchDateTime(dateText, value); if (parsed) setScheduledAt(parsed); }} placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} /></View>
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" onPress={() => setPickerMode('date')} style={[styles.dateButton, { borderColor: colors.line, backgroundColor: colors.surface }]}>
              <CalendarDays size={19} color={colors.primary} /><AppText variant="small">{formatFrenchDate(scheduledAt)}</AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setPickerMode('time')} style={[styles.dateButton, { borderColor: colors.line, backgroundColor: colors.surface }]}>
              <Clock3 size={19} color={colors.primary} /><AppText variant="small">{formatFrenchTime(scheduledAt)}</AppText>
            </Pressable>
          </>
        )}
      </View>
      <Input label="Durée (minutes, facultative)" value={durationMinutes} onChangeText={(value) => setDurationMinutes(value.replace(/\D/g, ''))} keyboardType="numeric" maxLength={3} placeholder="30" />
      <Input label="Lieu (facultatif)" value={location} onChangeText={setLocation} maxLength={240} placeholder="Adresse ou lieu du rendez-vous" />
      {type === 'APPOINTMENT' && <>
        <Input label="Professionnel de santé (facultatif)" value={specialistName} onChangeText={setSpecialistName} maxLength={120} placeholder="Ex. Dr Martin, cardiologue" />
        <Input label="Personne qui accompagne (facultatif)" value={companionName} onChangeText={setCompanionName} maxLength={120} placeholder="Ex. Sophie" />
      </>}
      <Input label="Détails ou notes (facultatif)" value={description} onChangeText={setDescription} multiline maxLength={500} placeholder="Questions à poser, consignes ou informations utiles" />
      <ErrorText message={error} />
      <Button label={editing ? 'Enregistrer les modifications' : 'Ajouter à l’agenda partagé'} onPress={() => { void submit(); }} loading={saving} />
      {onCancel && <Button label="Annuler" variant="ghost" onPress={onCancel} disabled={saving} />}

      {Platform.OS === 'android' && pickerMode && <DateTimePicker value={scheduledAt} mode={pickerMode} display="default" onChange={onDateTimeChange} />}
      <Modal visible={Platform.OS === 'ios' && pickerMode !== null} transparent animationType="fade" onRequestClose={() => setPickerMode(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.pickerDialog, { backgroundColor: colors.surface }]}>
            <AppText variant="title">{pickerMode === 'date' ? 'Choisir la date' : 'Choisir l’heure'}</AppText>
            {pickerMode && <DateTimePicker value={scheduledAt} mode={pickerMode} display="spinner" locale="fr-FR" onChange={onDateTimeChange} />}
            <Button label="Terminé" onPress={() => setPickerMode(null)} />
          </View>
        </View>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: 4 },
  segmentOption: { flex: 1, minHeight: 52, justifyContent: 'center', borderRadius: radius.sm },
  segmentText: { textAlign: 'center', fontWeight: '700' },
  dateFields: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  dateButton: { flex: 1, minHeight: 58, borderWidth: 1, borderRadius: radius.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  disabled: { opacity: 0.6 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(0,0,0,0.45)' },
  pickerDialog: { borderRadius: radius.card, padding: spacing.md, gap: spacing.md },
});
