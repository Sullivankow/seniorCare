import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Mail, Phone, UserRound } from 'lucide-react-native';
import { Card, Button, ErrorText, Input, AppText } from '../../components/ui';
import { userApi } from '../../api/endpoints';
import { User } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';

interface Props {
  readonly user: User;
  readonly onUpdated: (user: User) => Promise<void>;
  readonly profileCard?: boolean;
}

export function ProfileDetailsForm({ user, onUpdated, profileCard = false }: Props) {
  const { colors } = useAppearance();
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setFullName(user.fullName);
    setEmail(user.email);
    setPhone(user.phone ?? '');
  }, [user.fullName, user.email, user.phone]);

  const save = async () => {
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const updatedUser = await userApi.updateProfile({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim() || null });
      await onUpdated(updatedUser);
      setSaved(true);
      if (profileCard) setEditing(false);
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  if (profileCard && !editing) {
    return (
      <Card style={styles.profileCard}>
        <View style={styles.profileHeading}>
          <View style={[styles.profileAvatar, { backgroundColor: colors.primarySoft }]}>
            <UserRound size={28} color={colors.primary} />
          </View>
          <View style={styles.profileIdentity}>
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>MES COORDONNÉES</AppText>
            <AppText variant="title" style={styles.name}>{user.fullName}</AppText>
          </View>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.line }]} />
        <ProfileLine icon={<Mail size={20} color={colors.primary} />} label="Adresse e-mail" value={user.email} />
        <ProfileLine icon={<Phone size={20} color={colors.primary} />} label="Téléphone" value={user.phone || 'Non renseigné'} />
        <Pressable accessibilityRole="button" onPress={() => { setEditing(true); setSaved(false); }} style={({ pressed }) => [styles.editButton, { borderColor: colors.line, backgroundColor: colors.bg, opacity: pressed ? 0.75 : 1 }]}>
          <AppText color={colors.primary} style={styles.editLabel}>Modifier mes coordonnées</AppText>
        </Pressable>
      </Card>
    );
  }

  return (
    <Card>
      <AppText variant="title">Mes coordonnées</AppText>
      <Input label="Nom complet" value={fullName} onChangeText={setFullName} autoCapitalize="words" maxLength={100} />
      <Input label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Input label="Téléphone (visible par vos proches reliés)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} placeholder="06 12 34 56 78" />
      <ErrorText message={error} />
      {saved && <AppText>Profil enregistré.</AppText>}
      <Button label="Enregistrer les coordonnées" onPress={() => void save()} loading={loading} disabled={!fullName.trim() || !email.trim()} />
      {profileCard && <Button label="Annuler" variant="ghost" onPress={() => { setEditing(false); setError(null); setFullName(user.fullName); setEmail(user.email); setPhone(user.phone ?? ''); }} disabled={loading} />}
    </Card>
  );
}

function ProfileLine({ icon, label, value }: { readonly icon: React.ReactNode; readonly label: string; readonly value: string }) {
  const { colors } = useAppearance();
  return <View style={styles.line}>
    <View style={[styles.lineIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
    <View style={styles.lineText}><AppText variant="small" color={colors.inkSoft}>{label}</AppText><AppText style={styles.lineValue}>{value}</AppText></View>
  </View>;
}

const styles = StyleSheet.create({
  profileCard: { gap: spacing.md },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  profileAvatar: { width: 58, height: 58, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  profileIdentity: { flex: 1, gap: 2 },
  eyebrow: { fontWeight: '700', letterSpacing: 0.6 },
  name: { fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lineIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, gap: 2 },
  lineValue: { fontWeight: '600' },
  editButton: { minHeight: 50, borderWidth: 1, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  editLabel: { fontWeight: '700' },
});
