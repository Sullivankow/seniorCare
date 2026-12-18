import React, { useCallback, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Mail, MapPin, Pencil, Phone, Stethoscope, Trash2 } from 'lucide-react-native';
import { AppText, Button, Card, Input, Screen } from '../../../../src/components/ui';
import { specialistsApi, SpecialistInput } from '../../../../src/api/endpoints';
import { Specialist } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { radius, spacing } from '../../../../src/theme';
import { EmptyCard, ErrorCard, FormSheet, LoadingCard } from '../../../../src/features/family/FamilyUi';
import { getErrorMessage } from '../../../../src/utils/errorMessage';

const emptyForm: SpecialistInput = { fullName: '', specialty: '', phone: '', email: '', address: '', clinicName: '', notes: '' };

export default function SpecialistsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [specialists, setSpecialists] = useState<Specialist[] | null>(null);
  const [form, setForm] = useState<SpecialistInput>(emptyForm);
  const [editing, setEditing] = useState<Specialist | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setSpecialists(await specialistsApi.list(id)); setError(null); }
    catch (loadError: unknown) { setError(getErrorMessage(loadError)); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const beginEdit = (specialist: Specialist) => {
    setEditing(specialist);
    setForm({ fullName: specialist.fullName, specialty: specialist.specialty, phone: specialist.phone ?? '', email: specialist.email ?? '', address: specialist.address ?? '', clinicName: specialist.clinicName ?? '', notes: specialist.notes ?? '' });
    setShowForm(true);
  };

  const cancelForm = () => { setShowForm(false); setEditing(null); setForm(emptyForm); setError(null); };

  const save = async () => {
    const data = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value?.trim() || undefined])) as SpecialistInput;
    if (!data.fullName || !data.specialty) { setError('Renseignez le nom du spécialiste et sa spécialité.'); return; }
    setLoading(true); setError(null);
    try {
      if (editing) {
        const updated = await specialistsApi.update(id, editing.id, data);
        setSpecialists((items) => (items ?? []).map((item) => item.id === updated.id ? updated : item));
      } else {
        const created = await specialistsApi.create(id, data);
        setSpecialists((items) => [...(items ?? []), created].sort((a, b) => a.specialty.localeCompare(b.specialty) || a.fullName.localeCompare(b.fullName)));
      }
      setSavedMessage(editing ? 'Les coordonnées du spécialiste ont été mises à jour.' : 'Le spécialiste a été ajouté au répertoire.');
      cancelForm();
    } catch (saveError: unknown) { setError(getErrorMessage(saveError)); }
    finally { setLoading(false); }
  };

  const remove = (specialist: Specialist) => {
    const perform = async () => {
      try { await specialistsApi.delete(id, specialist.id); setSpecialists((items) => (items ?? []).filter((item) => item.id !== specialist.id)); setError(null); setSavedMessage('Le spécialiste a été retiré du répertoire.'); }
      catch (removeError: unknown) { setError(getErrorMessage(removeError)); }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Supprimer ${specialist.fullName} ?`)) void perform();
      return;
    }
    Alert.alert('Supprimer ce spécialiste ?', specialist.fullName, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => { void perform(); } },
    ]);
  };

  const open = async (url: string) => {
    try { await Linking.openURL(url); }
    catch { setError("Impossible d'ouvrir cette application sur cet appareil."); }
  };

  const update = (key: keyof SpecialistInput) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  return <Screen>
    <Stack.Screen options={{ title: name ? `Spécialistes de ${name}` : 'Médecins spécialistes', headerRight: () => null }} />
    <View style={styles.heading}>
      <AppText variant="huge">Médecins</AppText>
      <AppText color={colors.inkSoft}>Le répertoire partagé des professionnels qui accompagnent {name || 'votre proche'}.</AppText>
    </View>
    {specialists === null && !error && <LoadingCard label="Je récupère le répertoire médical…" />}
    {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}
    {savedMessage && <Card><AppText color={colors.ok}>{savedMessage}</AppText></Card>}
    <Button label="Ajouter un spécialiste" onPress={() => { setForm(emptyForm); setEditing(null); setShowForm(true); }} />
    <FormSheet visible={showForm} title={editing ? 'Modifier le spécialiste' : 'Nouveau spécialiste'} onClose={cancelForm}>
      <Card style={styles.formCard}>
        <AppText variant="title">{editing ? 'Modifier le spécialiste' : 'Nouveau spécialiste'}</AppText>
        <Input label="Nom du professionnel *" value={form.fullName} onChangeText={update('fullName')} autoCapitalize="words" maxLength={120} />
        <Input label="Spécialité *" value={form.specialty} onChangeText={update('specialty')} placeholder="Ex. cardiologue" autoCapitalize="words" maxLength={120} />
        <Input label="Téléphone" value={form.phone} onChangeText={update('phone')} keyboardType="phone-pad" maxLength={30} />
        <Input label="E-mail" value={form.email} onChangeText={update('email')} keyboardType="email-address" autoCapitalize="none" maxLength={254} />
        <Input label="Cabinet ou établissement" value={form.clinicName} onChangeText={update('clinicName')} maxLength={120} />
        <Input label="Adresse" value={form.address} onChangeText={update('address')} multiline maxLength={240} />
        <Input label="Notes utiles" value={form.notes} onChangeText={update('notes')} multiline maxLength={500} placeholder="Par exemple : entrée côté cour, secrétariat à appeler…" />
        <Button label={editing ? 'Enregistrer les modifications' : 'Enregistrer le spécialiste'} onPress={() => { void save(); }} loading={loading} />
        <Button label="Annuler" variant="ghost" onPress={cancelForm} disabled={loading} />
      </Card>
    </FormSheet>

    <AppText variant="title">Répertoire ({specialists?.length ?? 0})</AppText>
    {specialists?.length === 0 ? (
      <EmptyCard title="Aucun médecin noté" detail="Ajoutez ses coordonnées pour les retrouver et les partager avec les proches liés." />
    ) : specialists?.map((specialist) => (
      <Card key={specialist.id} style={styles.specialistCard}>
        <View style={styles.cardHeading}>
          <View style={[styles.icon, { backgroundColor: colors.accentRoseSoft }]}><Stethoscope size={21} color={colors.accentRose} /></View>
          <View style={styles.identity}>
            <AppText style={styles.doctorName}>{specialist.fullName}</AppText>
            <AppText color={colors.primary}>{specialist.specialty}</AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${specialist.fullName}`} onPress={() => beginEdit(specialist)} style={styles.iconButton}><Pencil size={19} color={colors.primary} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${specialist.fullName}`} onPress={() => remove(specialist)} style={styles.iconButton}><Trash2 size={18} color={colors.inkSoft} /></Pressable>
        </View>
        {specialist.clinicName ? <AppText color={colors.inkSoft}>{specialist.clinicName}</AppText> : null}
        {specialist.phone ? <ContactAction icon={<Phone size={18} color={colors.primary} />} label={specialist.phone} onPress={() => { void open(`tel:${specialist.phone}`); }} /> : null}
        {specialist.email ? <ContactAction icon={<Mail size={18} color={colors.primary} />} label={specialist.email} onPress={() => { void open(`mailto:${specialist.email}`); }} /> : null}
        {specialist.address ? <ContactAction icon={<MapPin size={18} color={colors.primary} />} label={specialist.address} onPress={() => { void open(`https://maps.google.com/?q=${encodeURIComponent(specialist.address!)}`); }} /> : null}
        {specialist.notes ? <AppText variant="small" color={colors.inkSoft}>{specialist.notes}</AppText> : null}
      </Card>
    ))}
  </Screen>;
}

function ContactAction({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  const { colors } = useAppearance();
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.contactAction}><View>{icon}</View><AppText color={colors.primary} style={styles.contactLabel}>{label}</AppText></Pressable>;
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  formCard: { gap: spacing.md },
  specialistCard: { gap: spacing.sm },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 48, height: 48, borderRadius: radius.icon, justifyContent: 'center', alignItems: 'center' },
  identity: { flex: 1, gap: 2 },
  doctorName: { fontWeight: '700' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  contactAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  contactLabel: { flex: 1, textDecorationLine: 'underline' },
});
