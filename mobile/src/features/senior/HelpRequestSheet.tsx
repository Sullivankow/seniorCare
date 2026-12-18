import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CarFront, Check, ClipboardList, HeartHandshake, House, Pill, ShoppingBasket, UsersRound, X } from 'lucide-react-native';
import { AppText, Button, Card } from '../../components/ui';
import { helpRequestsApi, HelpRequestCategory } from '../../api/endpoints';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';

const OPTIONS: { category: HelpRequestCategory; title: string; icon: typeof ShoppingBasket }[] = [
  { category: 'GROCERIES', title: 'Faire des courses', icon: ShoppingBasket },
  { category: 'TRANSPORT', title: 'Être accompagné en voiture', icon: CarFront },
  { category: 'HOUSEKEEPING', title: 'Faire le ménage', icon: House },
  { category: 'PHARMACY', title: 'Aller à la pharmacie', icon: Pill },
  { category: 'APPOINTMENT', title: 'Aller à un rendez-vous', icon: ClipboardList },
  { category: 'COMPANIONSHIP', title: 'Recevoir une visite', icon: HeartHandshake },
  { category: 'OTHER', title: 'Autre demande', icon: UsersRound },
];

export function HelpRequestSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useAppearance();
  const [members, setMembers] = useState<{ id: string; fullName: string }[]>([]);
  const [selectedMember, setSelectedMember] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<HelpRequestCategory | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!visible) return;
    setLoading(true); setError('');
    helpRequestsApi.familyMembers().then((list) => { setMembers(list); if (list.length === 1) setSelectedMember(list[0].id); })
      .catch(() => setError('Impossible de charger vos proches. Réessayez.')).finally(() => setLoading(false));
  }, [visible]);
  const send = async () => {
    if (!selectedMember || !selectedCategory) return;
    setSending(true); setError('');
    try { await helpRequestsApi.create(selectedMember, selectedCategory); onClose(); setSelectedCategory(null); Alert.alert('Demande envoyée', `${members.find((member) => member.id === selectedMember)?.fullName ?? 'Votre proche'} a été prévenu.`); }
    catch { setError("La demande n'a pas pu être envoyée. Vérifiez votre connexion et réessayez."); }
    finally { setSending(false); }
  };
  return <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <View style={[styles.sheet, { backgroundColor: colors.bg }]}>
      <View style={styles.header}><View style={{ flex: 1 }}><AppText variant="title">Demander de l'aide</AppText><AppText color={colors.inkSoft}>Choisissez ce dont vous avez besoin.</AppText></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={[styles.close, { backgroundColor: colors.surface }]}><X color={colors.ink} size={22} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="small" color={colors.inkSoft} style={styles.label}>VOTRE BESOIN</AppText>
        {OPTIONS.map(({ category, title, icon: Icon }) => {
          const chosen = selectedCategory === category;
          return <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => setSelectedCategory(category)} style={({ pressed }) => [styles.option, { backgroundColor: chosen ? colors.primarySoft : colors.surface, borderColor: chosen ? colors.primary : colors.line, opacity: pressed ? 0.78 : 1 }]}>
            <Icon size={24} color={colors.primary} /><AppText style={styles.optionTitle}>{title}</AppText>{chosen && <Check size={21} color={colors.primary} />}
          </Pressable>;
        })}
        <AppText variant="small" color={colors.inkSoft} style={styles.label}>À QUI ENVOYER LA DEMANDE ?</AppText>
        {loading ? <ActivityIndicator color={colors.primary} /> : members.length === 0 ? <Card><AppText>Aucun membre de la famille n'est encore lié à votre compte.</AppText></Card> : members.map((member) => {
          const chosen = selectedMember === member.id;
          return <Pressable key={member.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => setSelectedMember(member.id)} style={[styles.member, { backgroundColor: chosen ? colors.primarySoft : colors.surface, borderColor: chosen ? colors.primary : colors.line }]}>
            <AppText style={styles.optionTitle}>{member.fullName}</AppText>{chosen && <Check size={20} color={colors.primary} />}
          </Pressable>;
        })}
        <AppText variant="small" color={colors.inkSoft}>Votre proche recevra la demande et pourra choisir un jour pour l'ajouter à votre agenda.</AppText>
        {!!error && <AppText color={colors.danger}>{error}</AppText>}
        <Button label="Envoyer la demande" onPress={() => void send()} loading={sending} disabled={!selectedMember || !selectedCategory || loading || members.length === 0} />
      </ScrollView>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({ sheet: { flex: 1, paddingTop: spacing.lg }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md }, close: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }, content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm, paddingBottom: 40 }, label: { fontWeight: '700', letterSpacing: 0.7, marginTop: spacing.md }, option: { minHeight: 60, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, optionTitle: { flex: 1, fontSize: 17, fontWeight: '600' }, member: { minHeight: 54, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center' } });
