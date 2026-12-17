import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { AppText, Button, Card, ErrorText, Input, Screen } from "../../components/ui";
import { supportApi } from "../../api/endpoints";
import type { SupportTicket, SupportTicketStatus } from "../../types";
import { useAppearance } from "../../context/AppearanceContext";
import { radius, spacing } from "../../theme";
import { getErrorMessage } from "../../utils/errorMessage";

const categories: { value: SupportTicket["category"]; label: string }[] = [
  { value: "BUG", label: "Problème technique" }, { value: "ACCOUNT", label: "Mon compte" },
  { value: "QUESTION", label: "Question" }, { value: "OTHER", label: "Autre" },
];
const statusLabels: Record<SupportTicketStatus, string> = {
  OPEN: "Reçu", IN_PROGRESS: "En cours de traitement", WAITING_USER: "Votre réponse est attendue", RESOLVED: "Résolu",
};

/** Espace de contact partagé par les comptes seniors et famille. */
export function SupportCenter() {
  const { colors } = useAppearance();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [creating, setCreating] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<SupportTicket["category"]>("QUESTION");
  const [priority, setPriority] = useState<SupportTicket["priority"]>("NORMAL");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const currentTickets = await supportApi.listMine();
      setTickets(currentTickets);
      setSelected((current) => current ? currentTickets.find((ticket) => ticket.id === current.id) ?? current : null);
    }
    catch (reason) { setError(getErrorMessage(reason)); }
  }, []);
  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => { void load(); }, 30_000);
    return () => clearInterval(timer);
  }, [load]));

  const submit = async () => {
    setError(null); setLoading(true);
    try {
      await supportApi.create({ subject: subject.trim(), message: message.trim(), category, priority });
      setSubject(""); setMessage(""); setCreating(false); setPriority("NORMAL");
      await load();
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  };

  const submitReply = async () => {
    if (!selected || reply.trim().length === 0) return;
    setLoading(true); setError(null);
    try {
      const updated = await supportApi.reply(selected.id, reply.trim());
      setSelected(updated); setReply("");
      setTickets((current) => current.map((ticket) => ticket.id === updated.id ? updated : ticket));
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  };

  if (selected) return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={() => setSelected(null)}><AppText color={colors.primary}>‹ Retour à mes demandes</AppText></Pressable>
      <AppText variant="huge">{selected.subject}</AppText>
      <AppText color={colors.inkSoft}>{statusLabels[selected.status]}</AppText>
      {selected.messages.map((item, index) => (
        <Card key={`${item.createdAt}-${index}`} style={[styles.message, item.authorRole === "ADMIN" && { borderColor: colors.primary }]}>
          <AppText variant="small" color={colors.inkSoft}>{item.authorRole === "ADMIN" ? "Équipe SeniorCare" : "Vous"} · {formatDate(item.createdAt)}</AppText>
          <AppText>{item.body}</AppText>
        </Card>
      ))}
      {selected.status !== "RESOLVED" && <Card style={styles.form}>
        <AppText variant="title">Ajouter une précision</AppText>
        <TextInput accessibilityLabel="Votre réponse" value={reply} onChangeText={setReply} multiline maxLength={5000} textAlignVertical="top" placeholder="Votre réponse" placeholderTextColor={colors.inkSoft} style={[styles.messageInput, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]} />
        <Button label="Envoyer" onPress={() => void submitReply()} loading={loading} disabled={reply.trim().length === 0} />
      </Card>}
      <AppText variant="small" color={colors.inkSoft}>Cette conversation s’actualise automatiquement toutes les 30 secondes.</AppText>
      <ErrorText message={error} />
    </Screen>
  );

  return (
    <Screen>
      <AppText variant="huge">Aide et contact</AppText>
      <AppText color={colors.inkSoft}>Envoyez votre question ou signalez un problème. Notre équipe pourra vous répondre dans cette application.</AppText>
      {!creating ? <Button label="Écrire au support" onPress={() => { setError(null); setCreating(true); }} /> : (
        <Card style={styles.form}>
          <AppText variant="title">Nouvelle demande</AppText>
          <Input label="Sujet" value={subject} onChangeText={setSubject} maxLength={120} placeholder="Ex. Je n’arrive pas à ouvrir mes photos" />
          <AppText variant="small" style={styles.fieldLabel}>Catégorie</AppText>
          <View style={styles.chips}>{categories.map((item) => <Choice key={item.value} label={item.label} selected={category === item.value} onPress={() => setCategory(item.value)} />)}</View>
          <AppText variant="small" style={styles.fieldLabel}>Urgence</AppText>
          <View style={styles.chips}>
            <Choice label="Normale" selected={priority === "NORMAL"} onPress={() => setPriority("NORMAL")} />
            <Choice label="Prioritaire" selected={priority === "PRIORITY"} onPress={() => setPriority("PRIORITY")} />
          </View>
          <AppText variant="small" style={styles.fieldLabel}>Votre message</AppText>
          <TextInput accessibilityLabel="Votre message" value={message} onChangeText={setMessage} multiline maxLength={5000} textAlignVertical="top" placeholder="Décrivez votre besoin. N’ajoutez pas d’informations médicales sensibles." placeholderTextColor={colors.inkSoft} style={[styles.messageInput, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]} />
          <AppText variant="small" color={colors.inkSoft}>{message.length}/5000 · N’envoyez pas d’informations médicales sensibles.</AppText>
          <ErrorText message={error} />
          <Button label="Envoyer la demande" onPress={() => void submit()} loading={loading} disabled={subject.trim().length < 5 || message.trim().length < 10} />
          <Button label="Annuler" variant="ghost" onPress={() => setCreating(false)} disabled={loading} />
        </Card>
      )}
      <AppText variant="title">Mes demandes</AppText>
      {loading && tickets.length === 0 ? <ActivityIndicator color={colors.primary} /> : null}
      {!loading && tickets.length === 0 ? <Card><AppText color={colors.inkSoft}>Vous n’avez pas encore envoyé de demande.</AppText></Card> : null}
      {tickets.map((ticket) => (
        <Pressable key={ticket.id} accessibilityRole="button" onPress={() => { setError(null); setSelected(ticket); }}>
          <Card style={styles.ticket}>
            <View style={styles.ticketHeading}><AppText variant="title" style={styles.subject}>{ticket.subject}</AppText><AppText variant="small" color={colors.primary}>{statusLabels[ticket.status]}</AppText></View>
            <AppText variant="small" color={colors.inkSoft}>{ticket.messages.at(-1)?.body ?? "Aucun message"}</AppText>
            <AppText variant="small" color={colors.inkSoft}>{formatDate(ticket.updatedAt)}</AppText>
          </Card>
        </Pressable>
      ))}
      <ErrorText message={error} />
    </Screen>
  );
}

function Choice({ label, selected, onPress }: { readonly label: string; readonly selected: boolean; readonly onPress: () => void }) {
  const { colors } = useAppearance();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.choice, { borderColor: selected ? colors.primary : colors.line, backgroundColor: selected ? colors.primarySoft : colors.surface }]}><AppText variant="small" color={selected ? colors.primary : colors.ink}>{label}</AppText></Pressable>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm }, fieldLabel: { fontWeight: "600" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minHeight: 42, borderWidth: 1, borderRadius: radius.pill, justifyContent: "center", paddingHorizontal: 14 },
  messageInput: { minHeight: 130, borderWidth: 1, borderRadius: radius.button, padding: 14, fontSize: 16 },
  ticket: { gap: 8 }, ticketHeading: { gap: 6 }, subject: { fontWeight: "700" }, message: { gap: 8 },
});
