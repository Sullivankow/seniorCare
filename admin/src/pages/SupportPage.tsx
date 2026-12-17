import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Send } from "lucide-react";
import type { AdminUser, SupportTicket, TicketStatus } from "../types";
import { EmptyState, Initials, PageTitle, StatusBadge } from "../components/ui";

const ticketTone = { Prioritaire: "danger", "À traiter": "warning", Question: "neutral" } as const;

export function SupportPage({ tickets, users, onReply, initialTicketId, onCloseTicket }: Readonly<{ tickets: SupportTicket[]; users: AdminUser[]; onReply: (ticketId: number, message: string, status: TicketStatus) => void; initialTicketId: number | null; onCloseTicket: () => void }>) {
  const [filter, setFilter] = useState("Tous");
  const [activeId, setActiveId] = useState<number | null>(initialTicketId);
  const [reply, setReply] = useState("");
  const filtered = useMemo(() => tickets.filter((ticket) => filter === "Tous" || ticket.status === filter || ticket.priority === filter), [tickets, filter]);
  const activeTicket = tickets.find((ticket) => ticket.id === activeId);
  const person = users.find((user) => user.id === activeTicket?.userId);
  const filters = ["Tous", "Ouvert", "En cours", "En attente de l'utilisateur", "Résolu", "Prioritaire"];

  useEffect(() => {
    setActiveId(initialTicketId);
  }, [initialTicketId]);

  if (tickets.length === 0) return <>
    <PageTitle eyebrow="Aide aux utilisateurs" title="Support & bugs" description="Le backend ne gère pas encore les demandes de support." />
    <section className="panel"><EmptyState>Aucun ticket disponible : aucun module de support n’est configuré dans l’API.</EmptyState></section>
  </>;

  if (activeTicket) return <>
    <button className="back-link" onClick={() => { setActiveId(null); onCloseTicket(); }}><ArrowLeft size={16} /> Retour aux tickets</button>
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
      <section className="panel"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Ticket n° {activeTicket.id} · {activeTicket.createdAt}</p><h1 className="mt-2 text-xl font-semibold">{activeTicket.subject}</h1><p className="mt-2 text-sm text-muted">{activeTicket.category} · signalé par {person?.name}</p></div><StatusBadge tone={activeTicket.priority === "Prioritaire" ? "danger" : "warning"}>{activeTicket.priority}</StatusBadge></div>
        <div className="my-6 space-y-3 border-y border-line py-5">{activeTicket.messages.map((message, index) => <div key={`${message.author}-${index}`} className={`message-bubble ${message.fromAdmin ? "message-admin" : ""}`}><p className="mb-1 text-[11px] font-semibold text-muted">{message.author}</p><p className="text-sm leading-6">{message.body}</p></div>)}</div>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!reply.trim()) return;
          onReply(activeTicket.id, reply.trim(), activeTicket.status);
          setReply("");
        }}><label className="mb-2 block text-sm font-semibold" htmlFor="reply">Votre réponse</label><textarea id="reply" className="text-area" value={reply} onChange={(event) => setReply(event.target.value)} placeholder={`Écrire une réponse à ${person?.name.split(" ")[0] ?? "l'utilisateur"}…`} /><div className="mt-3 flex flex-wrap justify-between gap-3"><select className="filter-select" aria-label="Statut après réponse" value={activeTicket.status} onChange={(event) => onReply(activeTicket.id, "", event.target.value as TicketStatus)}>{["Ouvert", "En cours", "En attente de l'utilisateur", "Résolu"].map((status) => <option key={status}>{status}</option>)}</select><button className="button-primary" type="submit"><Send size={15} /> Envoyer la réponse</button></div><p className="mt-3 text-xs text-muted">En mode démo, le message reste dans ce navigateur et n’est pas envoyé.</p></form>
      </section>
      <aside className="panel"><h2 className="font-semibold">Contexte technique</h2><p className="mt-1 text-xs text-muted">Joint automatiquement au signalement</p><p className="mt-5 rounded-xl bg-canvas p-4 text-sm leading-6">{activeTicket.context}</p><p className="mt-3 text-xs text-muted">Aucune donnée de santé ni localisation n’est affichée.</p>{person && <div className="mt-6 border-t border-line pt-5"><h3 className="text-sm font-semibold">Compte concerné</h3><div className="mt-3 flex items-center gap-3"><Initials name={person.name} className="person-avatar" /><div><strong className="block text-sm">{person.name}</strong><span className="text-xs text-muted">{person.role} · {person.city}</span></div></div></div>}</aside>
    </div>
  </>;

  return <>
    <PageTitle eyebrow="Aide aux utilisateurs" title="Support & bugs" description={`${tickets.filter((ticket) => ticket.status !== "Résolu").length} signalements attendent une réponse. Le contexte technique est associé à chaque ticket.`} />
    <div className="mb-4 flex gap-2 overflow-x-auto pb-2">{filters.map((item) => <button key={item} className={`filter-chip ${filter === item ? "filter-chip-active" : ""}`} onClick={() => setFilter(item)}>{item}</button>)}</div>
    <section className="panel divide-y divide-line p-2 sm:px-5">{filtered.map((ticket) => { const user = users.find((item) => item.id === ticket.userId); return <button key={ticket.id} className="ticket-row" onClick={() => setActiveId(ticket.id)}><Initials name={user?.name ?? "SC"} className="person-avatar" /><span className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-semibold">N° {ticket.id} · {ticket.subject}</span><span className="mt-1 block truncate text-xs text-muted">{user?.name} ({user?.role}) · {ticket.createdAt} · {ticket.category}</span></span><span className="hidden gap-2 sm:flex"><StatusBadge tone={ticketTone[ticket.priority]}>{ticket.priority}</StatusBadge><StatusBadge tone={ticket.status === "Résolu" ? "good" : "warning"}>{ticket.status}</StatusBadge></span><ArrowRight size={14} className="text-muted sm:hidden" /></button>; })}</section>
  </>;
}
