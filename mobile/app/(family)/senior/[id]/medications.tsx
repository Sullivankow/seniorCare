import React, { useCallback, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Screen } from '../../../../src/components/ui';
import { medicationsApi } from '../../../../src/api/endpoints';
import { Medication } from '../../../../src/types';
import { MedicationForm } from '../../../../src/features/family/MedicationForm';
import { MedicationCard } from '../../../../src/features/family/MedicationCard';
import { EmptyCard, ErrorCard, FormSheet, LoadingCard } from '../../../../src/features/family/FamilyUi';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { getErrorMessage } from '../../../../src/utils/errorMessage';

/** Traitements : liste d'abord, prochaine prise en tête, ajout en feuille modale. */
export default function MedicationsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [medications, setMedications] = useState<Medication[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Medication | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    try { setMedications(await medicationsApi.list(id)); setError(null); }
    catch (loadError: unknown) { setError(getErrorMessage(loadError)); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const closeForm = () => { setFormOpen(false); setEditing(null); };

  const save = async (data: { name: string; dosage: string; times: string[]; instructions?: string }) => {
    setSaving(true); setError(null);
    try {
      if (editing) {
        const updated = await medicationsApi.update(id, editing.id, data);
        setMedications((items) => items?.map((item) => item.id === updated.id ? updated : item) ?? null);
      } else {
        await medicationsApi.create(id, data);
        await load();
      }
      closeForm();
    } catch (saveError: unknown) { setError(getErrorMessage(saveError)); throw saveError; }
    finally { setSaving(false); }
  };

  const confirmDelete = (medication: Medication) => {
    const remove = async () => {
      try {
        await medicationsApi.delete(id, medication.id);
        setMedications((items) => items?.filter((item) => item.id !== medication.id) ?? null);
        setError(null);
      } catch (removeError: unknown) { setError(getErrorMessage(removeError)); }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Supprimer ${medication.name} du traitement ?`)) void remove();
      return;
    }
    Alert.alert('Supprimer ce traitement ?', medication.name, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => { void remove(); } },
    ]);
  };

  const nextDose = medications ? nextMedicationDose(medications) : null;

  return (
    <Screen>
      <Stack.Screen options={{ title: name ? `Traitements de ${name}` : 'Soins et traitements', headerRight: () => null }} />
      <View style={styles.heading}>
        <AppText variant="huge">Traitements</AppText>
        <AppText color={colors.inkSoft}>
          Les médicaments et horaires de {name || 'votre proche'}, partagés pour garder les mêmes repères.
        </AppText>
      </View>

      {medications === null && !error && <LoadingCard label="Je récupère les traitements…" />}
      {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

      {nextDose && (
        <Card style={[styles.nextCard, { backgroundColor: colors.okSoft }]}>
          <AppText variant="small" color={colors.ok} style={styles.nextLabel}>Prochaine prise</AppText>
          <AppText variant="title">{nextDose}</AppText>
        </Card>
      )}

      <Button label="Ajouter un traitement" onPress={() => { setEditing(null); setFormOpen(true); }} />

      {medications?.length === 0 && (
        <EmptyCard
          title="Aucun traitement noté"
          detail="Ajoutez le premier traitement tel qu'il figure sur l'ordonnance."
        />
      )}
      {medications?.map((medication) => (
        <MedicationCard
          key={medication.id}
          medication={medication}
          onEdit={(med) => { setEditing(med); setFormOpen(true); }}
          onDelete={confirmDelete}
        />
      ))}

      <FormSheet
        visible={formOpen}
        title={editing ? 'Modifier le traitement' : 'Ajouter un traitement'}
        onClose={closeForm}
      >
        {formOpen && (
          <MedicationForm
            key={editing?.id ?? 'new-medication'}
            saving={saving}
            initialValue={editing ?? undefined}
            onSave={save}
            onCancel={closeForm}
          />
        )}
      </FormSheet>
    </Screen>
  );
}

function nextMedicationDose(medications: Medication[]): string | null {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const doses = medications.flatMap((med) =>
    med.times.map((time) => {
      const [h, m] = time.split(':').map(Number);
      return { med, time, minutes: h * 60 + m };
    }),
  ).sort((a, b) => a.minutes - b.minutes);
  const next = doses.find((d) => d.minutes >= nowMinutes) ?? doses[0];
  if (!next) return null;
  return `${next.med.name} · ${next.med.dosage} à ${next.time.replace(':', ' h ')}${next.minutes >= nowMinutes ? " aujourd'hui" : ' demain'}`;
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  nextCard: { gap: 2 },
  nextLabel: { fontWeight: '700' },
});
