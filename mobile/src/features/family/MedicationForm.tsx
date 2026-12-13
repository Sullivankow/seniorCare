import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Button, Card, ErrorText, Input } from '../../components/ui';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';

const PRESETS = [
  { label: 'Matin', time: '08:00' },
  { label: 'Midi', time: '12:00' },
  { label: 'Soir', time: '20:00' },
  { label: 'Coucher', time: '22:00' },
];

interface Props {
  readonly saving: boolean;
  readonly initialValue?: { name: string; dosage: string; times: string[]; instructions?: string | null };
  readonly onCancel?: () => void;
  readonly onSave: (value: { name: string; dosage: string; times: string[]; instructions?: string }) => Promise<void>;
}

/** Saisie guidée : les choix matin/midi/soir préremplissent une heure modifiable. */
export function MedicationForm({ saving, initialValue, onCancel, onSave }: Props) {
  const { colors } = useAppearance();
  const [name, setName] = useState(initialValue?.name ?? '');
  const [dosage, setDosage] = useState(initialValue?.dosage ?? '');
  const [times, setTimes] = useState<string[]>(initialValue?.times ?? []);
  const [customTime, setCustomTime] = useState('');
  const [instructions, setInstructions] = useState(initialValue?.instructions ?? '');
  const [error, setError] = useState<string | null>(null);

  const togglePreset = (time: string) => setTimes((current) =>
    current.includes(time) ? current.filter((value) => value !== time) : [...current, time].sort());

  const addCustomTime = () => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(customTime)) {
      setError('Saisissez une heure valide au format 08:30.');
      return;
    }
    setTimes((current) => [...new Set([...current, customTime])].sort());
    setCustomTime('');
    setError(null);
  };

  const submit = async () => {
    if (!name.trim() || !dosage.trim() || times.length === 0) {
      setError('Indiquez le médicament, la dose et au moins un horaire.');
      return;
    }
    setError(null);
    try {
      await onSave({ name: name.trim(), dosage: dosage.trim(), times, instructions: instructions.trim() || undefined });
      setName(''); setDosage(''); setTimes([]); setInstructions('');
    } catch {
      // L'écran parent affiche l'erreur réseau ; garder la saisie pour permettre une nouvelle tentative.
    }
  };

  return (
    <Card style={styles.form}>
      <AppText variant="title">{initialValue ? 'Modifier le traitement' : 'Ajouter un traitement'}</AppText>
      {!initialValue && <AppText variant="small" color={colors.inkSoft}>Renseignez les consignes telles qu’elles figurent sur l’ordonnance.</AppText>}
      <Input label="Médicament" value={name} onChangeText={setName} placeholder="Ex. Doliprane" maxLength={120} />
      <Input label="Dose à chaque prise" value={dosage} onChangeText={setDosage} placeholder="Ex. 1 comprimé" maxLength={80} />
      <AppText style={styles.label}>Heures de prise</AppText>
      <View style={styles.chips}>
        {PRESETS.map(({ label, time }) => {
          const selected = times.includes(time);
          return <Pressable key={time} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => togglePreset(time)} style={[styles.chip, { borderColor: selected ? colors.primary : colors.line, backgroundColor: selected ? colors.primarySoft : colors.surface }]}>
            <AppText variant="small" color={selected ? colors.primary : colors.ink}>{label} · {time}</AppText>
          </Pressable>;
        })}
      </View>
      <View style={styles.customRow}>
        <View style={styles.customInput}><Input label="Autre heure (HH:mm)" value={customTime} onChangeText={setCustomTime} placeholder="16:30" maxLength={5} /></View>
        <Pressable accessibilityRole="button" onPress={addCustomTime} style={[styles.addTime, { borderColor: colors.line }]}><AppText color={colors.primary}>Ajouter</AppText></Pressable>
      </View>
      {times.length > 0 && <AppText variant="small" color={colors.inkSoft}>Prises : {times.join(' · ')}</AppText>}
      <Input label="Consigne (facultatif)" value={instructions} onChangeText={setInstructions} placeholder="Ex. pendant le repas" maxLength={500} />
      <ErrorText message={error} />
      <Button label={initialValue ? 'Enregistrer les modifications' : 'Enregistrer le traitement'} onPress={() => void submit()} loading={saving} disabled={!name.trim() || !dosage.trim() || times.length === 0} />
      {onCancel && <Button label="Annuler" onPress={onCancel} variant="ghost" disabled={saving} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  label: { fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14 },
  customRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  customInput: { flex: 1 },
  addTime: { minHeight: 52, borderWidth: 1, borderRadius: radius.button, justifyContent: 'center', paddingHorizontal: 14 },
});
