import React, { useCallback, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Mail, MapPin, Pencil, Phone, Stethoscope } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Input, Screen } from '../../../../src/components/ui';
import { specialistsApi, SpecialistInput } from '../../../../src/api/endpoints';
import { Specialist } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { spacing } from '../../../../src/theme';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { SwipeToDelete } from '../../../../src/features/family/SwipeToDelete';

const emptyForm: SpecialistInput = { fullName: '', specialty: '', phone: '', email: '', address: '', clinicName: '', notes: '' };

export default function SpecialistsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [form, setForm] = useState<SpecialistInput>(emptyForm);
  const [editing, setEditing] = useState<Specialist | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setSpecialists((items) => items.map((item) => item.id === updated.id ? updated : item));
      } else {
        const created = await specialistsApi.create(id, data);
        setSpecialists((items) => [...items, created].sort((a, b) => a.specialty.localeCompare(b.specialty) || a.fullName.localeCompare(b.fullName)));
      }
      cancelForm();
    } catch (saveError: unknown) { setError(getErrorMessage(saveError)); }
    finally { setLoading(false); }
  };

  const remove = (specialist: Specialist) => {
    const perform = async () => {
      try { await specialistsApi.delete(id, specialist.id); setSpecialists((items) => items.filter((item) => item.id !== specialist.id)); setError(null); }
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
    <AppText variant="small" color={colors.primary} style={styles.eyebrow}>ESPACE FAMILLE</AppText>
    <AppText variant="huge">Médecins spécialistes</AppText>
    <AppText color={colors.inkSoft}>Un répertoire partagé pour retrouver facilement les professionnels qui accompagnent {name || 'votre proche'}.</AppText>
    <ErrorText message={error} />

    {!showForm ? (
      <Button label="Ajouter un spécialiste" onPress={() => { setForm(emptyForm); setEditing(null); setShowForm(true); }} />
    ) : (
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
    )}

    <AppText variant="title">Répertoire ({specialists.length})</AppText>
    {specialists.length === 0 ? (
      <Card><AppText color={colors.inkSoft}>Aucun spécialiste enregistré. Ajoutez ses coordonnées pour les retrouver et les partager avec les proches liés.</AppText></Card>
    ) : specialists.map((specialist) => (
      <SwipeToDelete
        key={specialist.id}
        disabled={loading}
        accessibilityLabel={`Supprimer ${specialist.fullName}`}
        onDelete={() => remove(specialist)}
      >
      <Card style={styles.specialistCard}>
        <View style={styles.cardHeading}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><Stethoscope size={21} color={colors.primary} /></View>
          <View style={styles.identity}>
            <AppText style={styles.doctorName}>{specialist.fullName}</AppText>
            <AppText color={colors.primary}>{specialist.specialty}</AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${specialist.fullName}`} onPress={() => beginEdit(specialist)} hitSlop={8} style={styles.iconButton}><Pencil size={19} color={colors.primary} /></Pressable>
        </View>
        {specialist.clinicName ? <AppText color={colors.inkSoft}>{specialist.clinicName}</AppText> : null}
        {specialist.phone ? <ContactAction icon={<Phone size={18} color={colors.primary} />} label={specialist.phone} onPress={() => { void open(`tel:${specialist.phone}`); }} /> : null}
        {specialist.email ? <ContactAction icon={<Mail size={18} color={colors.primary} />} label={specialist.email} onPress={() => { void open(`mailto:${specialist.email}`); }} /> : null}
        {specialist.address ? <ContactAction icon={<MapPin size={18} color={colors.primary} />} label={specialist.address} onPress={() => { void open(`https://maps.google.com/?q=${encodeURIComponent(specialist.address!)}`); }} /> : null}
        {specialist.notes ? <AppText variant="small" color={colors.inkSoft}>{specialist.notes}</AppText> : null}
      </Card>
      </SwipeToDelete>
    ))}
  </Screen>;
}

function ContactAction({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  const { colors } = useAppearance();
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.contactAction}><View>{icon}</View><AppText color={colors.primary} style={styles.contactLabel}>{label}</AppText></Pressable>;
}

const styles = StyleSheet.create({
  eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
  formCard: { gap: spacing.md },
  specialistCard: { gap: spacing.sm },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  identity: { flex: 1, gap: 2 },
  doctorName: { fontWeight: '700' },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  contactAction: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  contactLabel: { flex: 1, textDecorationLine: 'underline' },
});
