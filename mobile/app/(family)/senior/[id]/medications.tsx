import React, { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppText, ErrorText, Screen } from '../../../../src/components/ui';
import { medicationsApi } from '../../../../src/api/endpoints';
import { Medication } from '../../../../src/types';
import { MedicationForm } from '../../../../src/features/family/MedicationForm';
import { MedicationCard } from '../../../../src/features/family/MedicationCard';
import { SwipeToDelete } from '../../../../src/features/family/SwipeToDelete';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { getErrorMessage } from '../../../../src/utils/errorMessage';

export default function MedicationsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Medication | null>(null);

  const load = useCallback(async () => {
    try { setMedications(await medicationsApi.list(id)); setError(null); }
    catch (loadError: unknown) { setError(getErrorMessage(loadError)); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async (data: { name: string; dosage: string; times: string[]; instructions?: string }) => {
    setSaving(true); setError(null);
    try {
      if (editing) {
        const updated = await medicationsApi.update(id, editing.id, data);
        setMedications((items) => items.map((item) => item.id === updated.id ? updated : item));
        setEditing(null);
      } else {
        await medicationsApi.create(id, data);
        await load();
      }
    } catch (saveError: unknown) { setError(getErrorMessage(saveError)); throw saveError; }
    finally { setSaving(false); }
  };

  const confirmDelete = (medication: Medication) => {
    const remove = async () => {
      try { await medicationsApi.delete(id, medication.id); setMedications((items) => items.filter((item) => item.id !== medication.id)); setError(null); }
      catch (removeError: unknown) { setError(getErrorMessage(removeError)); }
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

  return <Screen>
    <Stack.Screen options={{ title: name ? `Traitements de ${name}` : 'Soins et traitements', headerRight: () => null }} />
    <AppText variant="small" color={colors.primary} style={{ fontWeight: '700', letterSpacing: 0.8 }}>ESPACE FAMILLE</AppText>
    <AppText variant="huge">Soins et traitements</AppText>
    <AppText color={colors.inkSoft}>Notez les médicaments et les heures prévues pour aider toute la famille à garder les mêmes repères.</AppText>
    <ErrorText message={error} />
    {!editing && <MedicationForm key="new-medication" saving={saving} onSave={save} />}
    <AppText variant="title">Traitements enregistrés</AppText>
    {medications.length === 0
      ? <AppText variant="small" color={colors.inkSoft}>Aucun traitement pour le moment. Ajoutez le premier ci-dessus.</AppText>
      : medications.map((medication) => editing?.id === medication.id ? (
        <MedicationForm
          key={`edit-${medication.id}`}
          saving={saving}
          initialValue={medication}
          onSave={save}
          onCancel={() => { setEditing(null); setError(null); }}
        />
      ) : (
        <SwipeToDelete
          key={medication.id}
          disabled={saving}
          accessibilityLabel={`Supprimer ${medication.name}`}
          onDelete={() => confirmDelete(medication)}
        >
          <MedicationCard medication={medication} onEdit={setEditing} />
        </SwipeToDelete>
      ))}
  </Screen>;
}
