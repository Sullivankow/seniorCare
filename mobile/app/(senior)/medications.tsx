import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { AppText, Button, Card, ErrorText, Screen } from '../../src/components/ui';
import { seniorMedicationsApi } from '../../src/api/endpoints';
import { Medication, SeniorMedicationPlan } from '../../src/types';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { getErrorMessage } from '../../src/utils/errorMessage';
import { spacing } from '../../src/theme';
import { syncMedicationReminders } from '../../src/services/medicationReminders';

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Prises du jour : chaque confirmation est persistée côté API avant le retour visuel. */
export default function SeniorMedicationsScreen() {
  const { colors } = useAppearance();
  const { user } = useAuth();
  const [plan, setPlan] = useState<SeniorMedicationPlan | null>(null);
  const [loadingDose, setLoadingDose] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const date = todayKey();

  const load = useCallback(async () => {
    try { setPlan(await seniorMedicationsApi.list(date)); setError(null); }
    catch (loadError: unknown) { setError(getErrorMessage(loadError)); }
  }, [date]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const markTaken = async (medication: Medication, time: string) => {
    const key = `${medication.id}:${time}`;
    setLoadingDose(key);
    try {
      await seniorMedicationsApi.markTaken(medication.id, date, time);
      setPlan((current) => current ? {
        ...current,
        taken: [...current.taken.filter((item) => !(item.medicationId === medication.id && item.scheduledTime === time)), {
          medicationId: medication.id, scheduledDate: date, scheduledTime: time, takenAt: new Date().toISOString(),
        }],
      } : current);
      setError(null);
      if (user) void syncMedicationReminders(user.id).catch(() => undefined);
    } catch (markError: unknown) { setError(getErrorMessage(markError)); }
    finally { setLoadingDose(null); }
  };

  const doses = (plan?.medications ?? []).flatMap((medication) => medication.times.map((time) => ({
    medication, time,
    taken: plan?.taken.some((item) => item.medicationId === medication.id && item.scheduledTime === time) ?? false,
  }))).sort((a, b) => a.time.localeCompare(b.time));

  return <Screen>
    <Stack.Screen options={{ title: 'Mes médicaments' }} />
    <AppText variant="huge">Mes prises du jour</AppText>
    <AppText color={colors.inkSoft}>Touchez « Pris » après avoir pris votre médicament.</AppText>
    {error && <ErrorText message={error} />}
    {!plan && !error && <Card><AppText>Chargement de vos traitements…</AppText></Card>}
    {plan && doses.length === 0 && <Card><AppText>Aucune prise prévue aujourd’hui.</AppText></Card>}
    {doses.map(({ medication, time, taken }) => {
      const key = `${medication.id}:${time}`;
      return <Card key={key} style={styles.dose}>
        <View style={styles.details}>
          <AppText variant="title">{medication.name}</AppText>
          <AppText>{medication.dosage} · {time}</AppText>
          {medication.instructions && <AppText variant="small" color={colors.inkSoft}>{medication.instructions}</AppText>}
          {taken && <AppText variant="small" color={colors.ok}>Pris ✓</AppText>}
        </View>
        <Button label={taken ? 'Pris' : 'Pris'} variant={taken ? 'success' : 'primary'} size="compact"
          disabled={taken || loadingDose !== null} loading={loadingDose === key} onPress={() => void markTaken(medication, time)} />
      </Card>;
    })}
  </Screen>;
}

const styles = StyleSheet.create({ dose: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, details: { flex: 1, gap: spacing.xs } });
