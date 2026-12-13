import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppText, Button, Card, Input, Screen } from '../../../../src/components/ui';
import { healthProfileApi } from '../../../../src/api/endpoints';
import { HealthProfile } from '../../../../src/types';
import { useAppearance } from '../../../../src/context/AppearanceContext';
import { radius, spacing } from '../../../../src/theme';
import { ErrorCard, LoadingCard } from '../../../../src/features/family/FamilyUi';
import { getErrorMessage } from '../../../../src/utils/errorMessage';
import { FileDown, Pencil } from 'lucide-react-native';
import * as Print from 'expo-print';
import { createHealthProfilePdfHtml, HealthProfilePdfSection } from '../../../../src/features/family/healthProfilePdf';

type ProfileForm = Omit<HealthProfile, 'id' | 'seniorId' | 'updatedBy' | 'updatedAt' | 'heightCm' | 'weightKg' | 'birthDate'> & { heightCm: string; weightKg: string; birthDate: string };
const emptyProfile: ProfileForm = {
  birthDate: '', heightCm: '', weightKg: '', bloodType: '', allergies: '', conditions: '',
  medicalNotes: '', mobilityNeeds: '', communicationNeeds: '', emergencyInstructions: '',
  emergencyContactName: '', emergencyContactPhone: '', insuranceProvider: '', insuranceNumber: '',
};

function toForm(profile: HealthProfile): ProfileForm {
  return {
    birthDate: profile.birthDate ? `${profile.birthDate.slice(8, 10)}/${profile.birthDate.slice(5, 7)}/${profile.birthDate.slice(0, 4)}` : '', heightCm: profile.heightCm == null ? '' : String(profile.heightCm), weightKg: profile.weightKg == null ? '' : String(profile.weightKg),
    bloodType: profile.bloodType ?? '', allergies: profile.allergies ?? '', conditions: profile.conditions ?? '',
    medicalNotes: profile.medicalNotes ?? '', mobilityNeeds: profile.mobilityNeeds ?? '',
    communicationNeeds: profile.communicationNeeds ?? '', emergencyInstructions: profile.emergencyInstructions ?? '',
    emergencyContactName: profile.emergencyContactName ?? '', emergencyContactPhone: profile.emergencyContactPhone ?? '',
    insuranceProvider: profile.insuranceProvider ?? '', insuranceNumber: profile.insuranceNumber ?? '',
  };
}

function parseFrenchDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText); const month = Number(monthText); const year = Number(yearText);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${yearText}-${monthText}-${dayText}`;
}

function calculateAge(birthDate: string) {
  const isoDate = parseFrenchDate(birthDate);
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1;
  return age >= 0 ? age : null;
}

/** Imprime uniquement le document HTML dans un iframe temporaire sur le web. */
function printHtmlOnWeb(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('title', 'Aperçu de la fiche santé PDF');
  frame.style.position = 'fixed';
  frame.style.width = '1px';
  frame.style.height = '1px';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.border = '0';
  frame.style.opacity = '0';

  const removeFrame = () => frame.remove();
  document.body.appendChild(frame);
  const frameDocument = frame.contentDocument;
  if (!frameDocument) {
    removeFrame();
    throw new Error("Impossible de préparer l'aperçu PDF dans ce navigateur.");
  }
  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

  // Wait for the iframe document to paint before opening the browser print dialog.
  window.setTimeout(() => {
    const printWindow = frame.contentWindow;
    if (!printWindow) {
      removeFrame();
      return;
    }
    printWindow.addEventListener('afterprint', removeFrame, { once: true });
    printWindow.focus();
    printWindow.print();
    window.setTimeout(removeFrame, 60_000);
  }, 100);
}

export default function HealthProfileScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { colors } = useAppearance();
  const [profile, setProfile] = useState<ProfileForm>(emptyProfile);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const savedProfile = await healthProfileApi.get(id);
      setProfile(toForm(savedProfile));
      setHasSavedProfile(Boolean(savedProfile.id));
      setIsEditing(!savedProfile.id);
      setError(null);
    }
    catch (loadError: unknown) { setError(getErrorMessage(loadError)); }
    finally { setLoading(false); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    const birthDate = profile.birthDate.trim() ? parseFrenchDate(profile.birthDate) : null;
    if (profile.birthDate.trim() && !birthDate) {
      setError('Saisissez une date valide au format JJ/MM/AAAA.');
      return;
    }
    setSaving(true); setError(null);
    try {
      const saved = await healthProfileApi.save(id, {
        ...profile,
        birthDate,
        heightCm: profile.heightCm === '' ? null : Number(profile.heightCm),
        weightKg: profile.weightKg === '' ? null : Number(profile.weightKg.replace(',', '.')),
        bloodType: profile.bloodType?.trim() || null,
        allergies: profile.allergies?.trim() || null,
        conditions: profile.conditions?.trim() || null,
        medicalNotes: profile.medicalNotes?.trim() || null,
        mobilityNeeds: profile.mobilityNeeds?.trim() || null,
        communicationNeeds: profile.communicationNeeds?.trim() || null,
        emergencyInstructions: profile.emergencyInstructions?.trim() || null,
        emergencyContactName: profile.emergencyContactName?.trim() || null,
        emergencyContactPhone: profile.emergencyContactPhone?.trim() || null,
        insuranceProvider: profile.insuranceProvider?.trim() || null,
        insuranceNumber: profile.insuranceNumber?.trim() || null,
      });
      setProfile(toForm(saved));
      setHasSavedProfile(true);
      setIsEditing(false);
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert('La fiche du proche est enregistrée.');
      else Alert.alert('Fiche enregistrée', 'Les informations sont disponibles aux proches autorisés.');
    } catch (saveError: unknown) { setError(getErrorMessage(saveError)); }
    finally { setSaving(false); }
  };

  const setText = (key: Exclude<keyof ProfileForm, 'heightCm' | 'weightKg'>) => (value: string) => setProfile((current) => ({ ...current, [key]: value }));
  const openPhone = async () => {
    if (!profile.emergencyContactPhone) return;
    try { await Linking.openURL(`tel:${profile.emergencyContactPhone}`); }
    catch { setError("Impossible d'ouvrir l'application téléphone."); }
  };

  const age = calculateAge(profile.birthDate);
  const pdfField = (label: string, value: string | null | undefined) => ({ label, value: value?.trim() || 'Non renseigné' });
  const pdfSections: HealthProfilePdfSection[] = [
    { title: 'Profil général', fields: [
      pdfField('Date de naissance', profile.birthDate ? `${profile.birthDate}${age === null ? '' : ` · ${age} ans`}` : null),
      pdfField('Taille', profile.heightCm ? `${profile.heightCm} cm` : null),
      pdfField('Poids', profile.weightKg ? `${profile.weightKg} kg` : null),
      pdfField('Groupe sanguin', profile.bloodType),
    ] },
    { title: 'Santé', fields: [
      pdfField('Allergies et intolérances', profile.allergies),
      pdfField('Pathologies ou antécédents', profile.conditions),
      pdfField('Autres informations médicales', profile.medicalNotes),
    ] },
    { title: 'Accompagnement et urgence', fields: [
      pdfField('Mobilité et aides', profile.mobilityNeeds),
      pdfField('Communication et habitudes', profile.communicationNeeds),
      pdfField('Consignes d’urgence', profile.emergencyInstructions),
      pdfField('Contact d’urgence', profile.emergencyContactName),
      pdfField('Téléphone du contact', profile.emergencyContactPhone),
    ] },
    { title: 'Assurance santé', fields: [
      pdfField('Organisme', profile.insuranceProvider),
      pdfField('Numéro d’adhérent', profile.insuranceNumber),
    ] },
  ];

  const exportPdf = async () => {
    setExporting(true);
    setError(null);
    try {
      const generatedAt = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
      const html = createHealthProfilePdfHtml(name || 'votre proche', pdfSections, generatedAt);
      if (Platform.OS === 'web') printHtmlOnWeb(html);
      else await Print.printAsync({ html });
    } catch (exportError: unknown) {
      setError(getErrorMessage(exportError));
    } finally {
      setExporting(false);
    }
  };

  return <Screen>
    <Stack.Screen options={{ title: name ? `Informations de ${name}` : 'Informations du proche', headerRight: () => null }} />
    <View style={styles.heading}>
      <AppText variant="huge">Fiche santé</AppText>
      <AppText color={colors.inkSoft}>Les repères utiles de {name || 'votre proche'}, partagés avec les proches reliés. Tous les champs sont facultatifs.</AppText>
    </View>
    {loading && !hasSavedProfile && <LoadingCard label="Je récupère la fiche santé…" />}
    {error && <ErrorCard message={error} onRetry={() => { void load(); }} />}

    {hasSavedProfile && !isEditing ? (
      <>
        <Card style={styles.section}>
          <AppText variant="title">Profil général</AppText>
          <ProfileRow label="Date de naissance" value={profile.birthDate ? `${profile.birthDate} · ${age === null ? '' : `${age} ans`}` : null} />
          <ProfileRow label="Taille" value={profile.heightCm ? `${profile.heightCm} cm` : null} />
          <ProfileRow label="Poids" value={profile.weightKg ? `${profile.weightKg} kg` : null} />
          <ProfileRow label="Groupe sanguin" value={profile.bloodType} />
        </Card>
        <Card style={styles.section}>
          <AppText variant="title">Santé</AppText>
          <ProfileRow label="Allergies et intolérances" value={profile.allergies} />
          <ProfileRow label="Pathologies ou antécédents" value={profile.conditions} />
          <ProfileRow label="Autres informations médicales" value={profile.medicalNotes} />
        </Card>
        <Card style={styles.section}>
          <AppText variant="title">Accompagnement et urgence</AppText>
          <ProfileRow label="Mobilité et aides" value={profile.mobilityNeeds} />
          <ProfileRow label="Communication et habitudes" value={profile.communicationNeeds} />
          <ProfileRow label="Consignes d’urgence" value={profile.emergencyInstructions} />
          <ProfileRow label="Contact d’urgence" value={profile.emergencyContactName} />
          <ProfileRow label="Téléphone du contact" value={profile.emergencyContactPhone} onPress={profile.emergencyContactPhone ? () => { void openPhone(); } : undefined} />
        </Card>
        <Card style={styles.section}>
          <AppText variant="title">Assurance santé</AppText>
          <ProfileRow label="Organisme" value={profile.insuranceProvider} />
          <ProfileRow label="Numéro d’adhérent" value={profile.insuranceNumber} />
        </Card>
        <AppText variant="small" color={colors.inkSoft}>Fiche renseignée par la famille. Vérifiez régulièrement que ces informations sont à jour.</AppText>
        <View style={styles.actionButtons}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Prévisualiser puis exporter la fiche en PDF"
            disabled={exporting}
            onPress={() => setPreviewVisible(true)}
            style={({ pressed }) => [styles.iconAction, { backgroundColor: colors.primary, borderColor: colors.primary }, pressed && styles.pressed, exporting && styles.disabled]}
          >
            {exporting ? <ActivityIndicator color={colors.white} /> : <FileDown size={22} color={colors.white} />}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Modifier la fiche"
            onPress={() => setIsEditing(true)}
            style={({ pressed }) => [styles.iconAction, { backgroundColor: colors.surface, borderColor: colors.line }, pressed && styles.pressed]}
          >
            <Pencil size={21} color={colors.primary} />
          </Pressable>
        </View>
      </>
    ) : (
      <>
    <Card style={styles.section}>
      <AppText variant="title">Profil général</AppText>
      <Input label="Date de naissance (JJ/MM/AAAA)" value={profile.birthDate} onChangeText={setText('birthDate')} placeholder="18/06/1942" keyboardType="numbers-and-punctuation" maxLength={10} />
      <AppText variant="small" color={colors.inkSoft}>{age === null ? 'L’âge sera calculé à partir de la date de naissance.' : `${age} ans`}</AppText>
      <View style={styles.row}>
        <View style={styles.half}><Input label="Taille (cm)" value={profile.heightCm} onChangeText={(value) => setProfile((current) => ({ ...current, heightCm: value.replace(/\D/g, '') }))} keyboardType="numeric" maxLength={3} /></View>
        <View style={styles.half}><Input label="Poids (kg)" value={profile.weightKg} onChangeText={(value) => setProfile((current) => ({ ...current, weightKg: value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1') }))} keyboardType="decimal-pad" maxLength={5} /></View>
      </View>
      <Input label="Groupe sanguin" value={profile.bloodType ?? ''} onChangeText={setText('bloodType')} placeholder="Ex. O+" autoCapitalize="characters" maxLength={5} />
    </Card>

    <Card style={styles.section}>
      <AppText variant="title">Santé</AppText>
      <Input label="Allergies et intolérances" value={profile.allergies ?? ''} onChangeText={setText('allergies')} multiline maxLength={1000} placeholder="Précisez la substance et la réaction connue." />
      <Input label="Pathologies ou antécédents importants" value={profile.conditions ?? ''} onChangeText={setText('conditions')} multiline maxLength={1500} />
      <Input label="Autres informations médicales" value={profile.medicalNotes ?? ''} onChangeText={setText('medicalNotes')} multiline maxLength={1000} placeholder="Les traitements et horaires se gèrent dans le service dédié." />
    </Card>

    <Card style={styles.section}>
      <AppText variant="title">Accompagnement</AppText>
      <Input label="Mobilité et aides nécessaires" value={profile.mobilityNeeds ?? ''} onChangeText={setText('mobilityNeeds')} multiline maxLength={500} placeholder="Ex. canne, fauteuil, aide pour les escaliers." />
      <Input label="Communication et habitudes utiles" value={profile.communicationNeeds ?? ''} onChangeText={setText('communicationNeeds')} multiline maxLength={500} />
      <Input label="Consignes utiles en cas d’urgence" value={profile.emergencyInstructions ?? ''} onChangeText={setText('emergencyInstructions')} multiline maxLength={1000} placeholder="Informations à transmettre aux secours ou aux soignants." />
    </Card>

    <Card style={styles.section}>
      <AppText variant="title">Contact d’urgence</AppText>
      <Input label="Nom" value={profile.emergencyContactName ?? ''} onChangeText={setText('emergencyContactName')} autoCapitalize="words" maxLength={120} />
      <Input label="Téléphone" value={profile.emergencyContactPhone ?? ''} onChangeText={setText('emergencyContactPhone')} keyboardType="phone-pad" maxLength={30} />
      {profile.emergencyContactPhone ? <Button label="Appeler le contact" variant="ghost" onPress={() => { void openPhone(); }} /> : null}
    </Card>

    <Card style={styles.section}>
      <AppText variant="title">Assurance santé (facultatif)</AppText>
      <Input label="Organisme" value={profile.insuranceProvider ?? ''} onChangeText={setText('insuranceProvider')} maxLength={120} />
      <Input label="Numéro d’adhérent" value={profile.insuranceNumber ?? ''} onChangeText={setText('insuranceNumber')} maxLength={80} />
    </Card>

    <AppText variant="small" color={colors.inkSoft}>
      Ces informations sont saisies par la famille et ne sont pas vérifiées par un professionnel de santé. Pensez à les actualiser lorsqu’elles changent.
    </AppText>
    <Button label="Enregistrer les informations" onPress={() => { void save(); }} loading={saving} disabled={loading} />
    {hasSavedProfile ? <Button label="Annuler les modifications" variant="ghost" onPress={() => { void load(); }} disabled={saving} /> : null}
      </>
    )}
    <Modal
      visible={previewVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setPreviewVisible(false)}
    >
      <View style={styles.previewOverlay}>
        <View style={[styles.previewSheet, { backgroundColor: colors.bg }]}>
          <AppText variant="title">Aperçu de la fiche PDF</AppText>
          <AppText variant="small" color={colors.inkSoft}>Vérifiez les informations ci-dessous avant de créer le document à partager.</AppText>
          <ScrollView style={styles.previewScroll} contentContainerStyle={styles.previewContent}>
            <Card style={[styles.previewHeader, { borderColor: colors.primary }]}>
              <AppText variant="small" color={colors.primary} style={styles.eyebrow}>SENIORCARE · DOSSIER FAMILIAL</AppText>
              <AppText variant="title">Fiche santé de {name || 'votre proche'}</AppText>
              <AppText variant="small" color={colors.inkSoft}>Document généré le {new Date().toLocaleDateString('fr-FR')}</AppText>
            </Card>
            {pdfSections.map((section) => (
              <Card key={section.title} style={styles.section}>
                <AppText variant="title">{section.title}</AppText>
                {section.fields.map(({ label, value }) => <ProfileRow key={label} label={label} value={value} />)}
              </Card>
            ))}
            <AppText variant="small" color={colors.inkSoft}>Informations déclarées par la famille. Vérifiez leur exactitude auprès des professionnels concernés.</AppText>
          </ScrollView>
          <View style={styles.previewActions}>
            <View style={styles.previewAction}><Button label="Retour" variant="ghost" onPress={() => setPreviewVisible(false)} disabled={exporting} /></View>
            <View style={styles.previewAction}><Button label="Enregistrer / partager en PDF" onPress={() => {
              setPreviewVisible(false);
              // Laisser le modal d'aperçu se fermer avant d'ouvrir l'interface d'impression native.
              setTimeout(() => { void exportPdf(); }, Platform.OS === 'web' ? 100 : 350);
            }} loading={exporting} /></View>
          </View>
        </View>
      </View>
    </Modal>
  </Screen>;
}

function ProfileRow({ label, value, onPress }: { label: string; value?: string | number | null; onPress?: () => void }) {
  const { colors } = useAppearance();
  // Lecture : les champs vides ne s'affichent pas, la fiche reste lisible d'un coup d'œil.
  if ((value === null || value === undefined || value === '') && !onPress) return null;
  const text = value === null || value === undefined || value === '' ? 'Non renseigné' : String(value);
  return (
    <View style={[styles.profileRow, { borderBottomColor: colors.line }]}>
      <AppText variant="small" color={colors.inkSoft}>{label}</AppText>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress}><AppText style={[styles.profileValue, { color: colors.primary }]}>{text}</AppText></Pressable>
      ) : <AppText style={styles.profileValue}>{text}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontWeight: '600' },
  heading: { gap: 4 },
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  profileRow: { gap: 3, paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth },
  profileValue: { fontWeight: '600' },
  actionButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  iconAction: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.button },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.55 },
  previewOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  previewSheet: { maxHeight: '92%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  previewScroll: { flexShrink: 1 },
  previewContent: { gap: spacing.sm, paddingBottom: spacing.sm },
  previewHeader: { gap: spacing.xs, borderWidth: 1 },
  previewActions: { flexDirection: 'row', gap: spacing.sm },
  previewAction: { flex: 1 },
});
