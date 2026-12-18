import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Send } from "lucide-react";
import type { AdminUser, SupportTicket, TicketStatus } from "../types";
import { EmptyState, Initials, PageTitle, StatusBadge } from "../components/ui";

const ticketTone = { Prioritaire: "danger", "À traiter": "warning", Question: "neutral" } as const;

export function SupportPage({ tickets, users, onRefresh, onReply, onStatusChange, initialTicketId, onCloseTicket }: Readonly<{ tickets: SupportTicket[]; users: AdminUser[]; onRefresh: () => Promise<void>; onReply: (ticketId: string, message: string) => Promise<void>; onStatusChange: (ticketId: string, status: TicketStatus) => Promise<void>; initialTicketId: string | null; onCloseTicket: () => void }>) {
  const [filter, setFilter] = useState("Tous");
  const [activeId, setActiveId] = useState<string | null>(initialTicketId);
  const [reply, setReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const filtered = useMemo(() => tickets.filter((ticket) => filter === "Tous" || ticket.status === filter || ticket.priority === filter), [tickets, filter]);
  const activeTicket = tickets.find((ticket) => ticket.id === activeId);
  const person = users.find((user) => user.id === activeTicket?.userId);
  const filters = ["Tous", "Ouvert", "En cours", "En attente de l'utilisateur", "Résolu", "Prioritaire"];

  useEffect(() => {
    setActiveId(initialTicketId);
  }, [initialTicketId]);

  if (tickets.length === 0) return <>
    <PageTitle eyebrow="Aide aux utilisateurs" title="Support & bugs" description="Les demandes des seniors et des proches apparaissent ici dès leur envoi." action={<button className="button-secondary" disabled={refreshing} onClick={() => { setRefreshing(true); void onRefresh().catch((reason: unknown) => setActionError(reason instanceof Error ? reason.message : "Actualisation impossible.")).finally(() => setRefreshing(false)); }}><RefreshCw size={15} /> Actualiser</button>} />
    <section className="panel"><EmptyState>Aucun ticket reçu pour le moment.</EmptyState></section>
    {actionError && <p role="alert" className="mt-3 text-sm text-coral">{actionError}</p>}
  </>;

  if (activeTicket) return <>
    <button className="back-link" onClick={() => { setActiveId(null); onCloseTicket(); }}><ArrowLeft size={16} /> Retour aux tickets</button>
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
      <section className="panel"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Ticket n° {activeTicket.id} · {activeTicket.createdAt}</p><h1 className="mt-2 text-xl font-semibold">{activeTicket.subject}</h1><p className="mt-2 text-sm text-muted">{activeTicket.category} · signalé par {person?.name}</p></div><StatusBadge tone={activeTicket.priority === "Prioritaire" ? "danger" : "warning"}>{activeTicket.priority}</StatusBadge></div>
        <div className="my-6 space-y-3 border-y border-line py-5">{activeTicket.messages.map((message, index) => <div key={`${message.author}-${index}`} className={`message-bubble ${message.fromAdmin ? "message-admin" : ""}`}><p className="mb-1 text-[11px] font-semibold text-muted">{message.author}</p><p className="text-sm leading-6">{message.body}</p></div>)}</div>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!reply.trim()) return;
          setSaving(true); setActionError(""); setActionSuccess("");
          void onReply(activeTicket.id, reply.trim()).then(() => { setReply(""); setActionSuccess("Réponse envoyée à l’utilisateur."); }).catch((reason: unknown) => setActionError(reason instanceof Error ? reason.message : "La réponse n’a pas pu être envoyée.")).finally(() => setSaving(false));
        }}><label className="mb-2 block text-sm font-semibold" htmlFor="reply">Votre réponse</label><textarea id="reply" className="text-area" value={reply} onChange={(event) => setReply(event.target.value)} placeholder={`Écrire une réponse à ${activeTicket.creatorName?.split(" ")[0] ?? person?.name.split(" ")[0] ?? "l'utilisateur"}…`} /><div className="mt-3 flex flex-wrap justify-between gap-3"><select className="filter-select" aria-label="Statut du ticket" value={activeTicket.status} onChange={(event) => { setActionError(""); setActionSuccess(""); void onStatusChange(activeTicket.id, event.target.value as TicketStatus).then(() => setActionSuccess("Statut du ticket mis à jour.")).catch((reason: unknown) => setActionError(reason instanceof Error ? reason.message : "Le statut n’a pas pu être modifié.")); }}>{["Ouvert", "En cours", "En attente de l'utilisateur", "Résolu"].map((status) => <option key={status}>{status}</option>)}</select><button className="button-primary" type="submit" disabled={saving || !reply.trim()}><Send size={15} /> {saving ? "Envoi…" : "Envoyer la réponse"}</button></div>{actionError && <p role="alert" className="mt-2 text-sm text-coral">{actionError}</p>}{actionSuccess && <p role="status" className="mt-2 text-sm text-green">{actionSuccess}</p>}</form>
      </section>
      <aside className="panel"><h2 className="font-semibold">Compte concerné</h2><div className="mt-3 flex items-center gap-3"><Initials name={activeTicket.creatorName ?? person?.name ?? "SC"} className="person-avatar" /><div><strong className="block text-sm">{activeTicket.creatorName ?? person?.name ?? "Compte indisponible"}</strong><span className="text-xs text-muted">{activeTicket.creatorRole ?? person?.role}</span>{activeTicket.creatorEmail && <span className="mt-1 block text-xs text-muted">{activeTicket.creatorEmail}</span>}</div></div><p className="mt-5 text-xs text-muted">Mis à jour : {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(activeTicket.updatedAt ?? activeTicket.createdAt))}</p></aside>
    </div>
  </>;

  return <>
    <PageTitle eyebrow="Aide aux utilisateurs" title="Support & bugs" description={`${tickets.filter((ticket) => ticket.status !== "Résolu").length} tickets restent à traiter. Les nouveaux tickets sont actualisés automatiquement toutes les 30 secondes.`} action={<button className="button-secondary" disabled={refreshing} onClick={() => { setRefreshing(true); void onRefresh().catch((reason: unknown) => setActionError(reason instanceof Error ? reason.message : "Actualisation impossible.")).finally(() => setRefreshing(false)); }}><RefreshCw size={15} /> Actualiser</button>} />
    <div className="mb-4 flex gap-2 overflow-x-auto pb-2">{filters.map((item) => <button key={item} className={`filter-chip ${filter === item ? "filter-chip-active" : ""}`} onClick={() => setFilter(item)}>{item}</button>)}</div>
    <section className="panel divide-y divide-line p-2 sm:px-5">{filtered.map((ticket) => { const user = users.find((item) => item.id === ticket.userId); const name = ticket.creatorName ?? user?.name ?? "Compte supprimé"; return <button key={ticket.id} className="ticket-row" onClick={() => setActiveId(ticket.id)}><Initials name={name} className="person-avatar" /><span className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-semibold">{ticket.subject}</span><span className="mt-1 block truncate text-xs text-muted">{name} ({ticket.creatorRole ?? user?.role}) · {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ticket.createdAt))} · {ticket.category}</span></span><span className="hidden gap-2 sm:flex"><StatusBadge tone={ticketTone[ticket.priority]}>{ticket.priority}</StatusBadge><StatusBadge tone={ticket.status === "Résolu" ? "good" : "warning"}>{ticket.status}</StatusBadge></span><ArrowRight size={14} className="text-muted sm:hidden" /></button>; })}{filtered.length === 0 && <EmptyState>Aucun ticket pour ce filtre.</EmptyState>}</section>
  </>;
}
