import React, { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Check, ChevronRight, Clock3, X } from 'lucide-react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { AppText, Button, Card, Screen } from '../../../src/components/ui';
import { helpRequestsApi, HelpRequest } from '../../../src/api/endpoints';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { spacing, radius } from '../../../src/theme';
import { confirmDestructiveAction } from '../../../src/utils/confirmDestructiveAction';

export default function HelpRequestsScreen() {
  const { colors } = useAppearance();
  const [items, setItems] = useState<HelpRequest[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [dateRequest, setDateRequest] = useState<HelpRequest | null>(null);
  const [date, setDate] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; });
  const load = useCallback(async () => { try { setItems(await helpRequestsApi.listForFamily()); setError(''); } catch { setError('Les demandes ne sont pas disponibles. Vérifiez votre connexion.'); } }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useRealtime({ [RealtimeEvents.HELP_REQUEST_UPDATED]: () => { void load(); } });
  const respond = async (item: HelpRequest, action: 'ACCEPT' | 'DECLINE', scheduledAt?: string) => {
    try { await helpRequestsApi.resolve(item.id, action, scheduledAt); setDateRequest(null); await load(); }
    catch { Alert.alert('Action impossible', 'Cette demande a peut-être déjà été traitée. Actualisez la liste et réessayez.'); await load(); }
  };
  const startAccept = (item: HelpRequest) => {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(10, 0, 0, 0); setDate(tomorrow); setDateRequest(item);
  };
  const onDateChange = (_event: DateTimePickerEvent, value?: Date) => { if (value) setDate(value); };
  const pending = (items ?? []).filter((item) => item.status === 'PENDING');
  const history = (items ?? []).filter((item) => item.status !== 'PENDING');
  return <>
    <Stack.Screen options={{ title: "Demandes d'aide" }} />
    <Screen reserveTabBarSpace refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <View style={styles.heading}><AppText variant="huge">Demandes d’aide</AppText><AppText color={colors.inkSoft}>Les demandes de vos proches, à organiser selon vos disponibilités.</AppText></View>
      {!!error && <AppText color={colors.danger}>{error}</AppText>}
      {items && pending.length === 0 && <Card><AppText variant="title">Tout est à jour</AppText><AppText color={colors.inkSoft}>Les nouvelles demandes apparaîtront ici.</AppText></Card>}
      {pending.map((item) => <Card key={item.id} style={styles.card}>
        <View style={styles.top}><View style={styles.icon}><Clock3 color={colors.primary} size={22} /></View><View style={{ flex: 1 }}><AppText variant="title" style={styles.title}>{item.title}</AppText><AppText color={colors.inkSoft}>{item.seniorName} · {new Date(item.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</AppText></View></View>
        {!!item.message && <AppText style={styles.message}>{item.message}</AppText>}
        <View style={styles.actions}><Pressable accessibilityRole="button" accessibilityLabel={`Refuser la demande : ${item.title}`} onPress={() => confirmDestructiveAction('Refuser cette demande ?', `La demande « ${item.title} » sera marquée comme refusée.`, () => { void respond(item, 'DECLINE'); }, 'Refuser')} style={[styles.decline, { borderColor: colors.line }]}><X color={colors.inkSoft} size={19} /><AppText color={colors.inkSoft}>Refuser</AppText></Pressable><Button label="Choisir un jour" onPress={() => startAccept(item)} /></View>
      </Card>)}
      {history.length > 0 && <><AppText variant="title" style={styles.section}>Demandes traitées</AppText>{history.map((item) => <Card key={item.id} style={styles.history}><View style={{ flex: 1 }}><AppText style={styles.title}>{item.title}</AppText><AppText variant="small" color={colors.inkSoft}>{item.seniorName} · {item.status === 'ACCEPTED' ? (item.scheduledAt ? `Ajoutée le ${new Date(item.scheduledAt).toLocaleDateString('fr-FR')}` : 'Ajoutée à l’agenda') : 'Refusée'}</AppText></View>{item.status === 'ACCEPTED' ? <Check color={colors.ok} /> : <ChevronRight color={colors.inkSoft} />}</Card>)}</>}
    </Screen>
    {dateRequest && <Modal visible animationType="slide" transparent onRequestClose={() => setDateRequest(null)}><View style={styles.modalBackdrop}><View style={[styles.dateSheet, { backgroundColor: colors.surface }]}>
      <AppText variant="title">Choisir un jour</AppText><AppText color={colors.inkSoft}>La tâche sera ajoutée à 10 h dans l’agenda partagé.</AppText>
      <DateTimePicker value={date} mode="date" display="spinner" minimumDate={new Date()} onChange={onDateChange} />
      <View style={styles.dateActions}><Pressable onPress={() => setDateRequest(null)} style={[styles.decline, { borderColor: colors.line }]}><AppText color={colors.inkSoft}>Annuler</AppText></Pressable><Button label="Ajouter à l’agenda" onPress={() => { const scheduled = new Date(date); scheduled.setHours(10, 0, 0, 0); void respond(dateRequest, 'ACCEPT', scheduled.toISOString()); }} /></View>
    </View></View></Modal>}
  </>;
}
const styles = StyleSheet.create({ heading: { gap: spacing.xs, marginBottom: spacing.md }, card: { marginBottom: spacing.md, gap: spacing.md }, top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }, title: { fontSize: 19, fontWeight: '700' }, message: { padding: spacing.sm, borderRadius: radius.sm }, actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, decline: { minHeight: 52, borderWidth: 1, borderRadius: radius.button, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, section: { marginTop: spacing.md, marginBottom: spacing.sm }, history: { marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0006' }, dateSheet: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, padding: spacing.lg, gap: spacing.md }, dateActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm } });
