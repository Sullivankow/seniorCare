import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { AdminUser } from "../types";
import { EmptyState, Initials, PageTitle, StatusBadge } from "../components/ui";

const userStatusTone = { Actif: "good", "Sans nouvelles": "warning", Désactivé: "neutral" } as const;

export function UsersPage({ users, onStatusChange }: Readonly<{ users: AdminUser[]; onStatusChange: (id: string, status: AdminUser["status"]) => void }>) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("Tous les rôles");
  const [status, setStatus] = useState("Tous les statuts");
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const filtered = useMemo(() => users.filter((user) => {
    const term = query.toLowerCase().trim();
    return (!term || `${user.name} ${user.email} ${user.city}`.toLowerCase().includes(term)) && (role === "Tous les rôles" || user.role === role) && (status === "Tous les statuts" || user.status === status);
  }), [users, query, role, status]);

  return <>
    <PageTitle eyebrow="Comptes" title="Utilisateurs" description="Recherchez les comptes et consultez leur activité. Les données affichées sont un extrait fictif en mode démo." />
    <section className="panel">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="search-field min-w-[220px] flex-1"><Search size={16} /><input aria-label="Rechercher un utilisateur" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, e-mail ou ville" /><button type="button" aria-label="Effacer la recherche" onClick={() => setQuery("")} className={query ? "" : "hidden"}><X size={15} /></button></label>
        <select className="filter-select" value={role} onChange={(event) => setRole(event.target.value)}><option>Tous les rôles</option><option>Senior</option><option>Famille</option></select>
        <select className="filter-select" value={status} onChange={(event) => setStatus(event.target.value)}><option>Tous les statuts</option><option>Actif</option><option>Sans nouvelles</option><option>Désactivé</option></select>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table"><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>Dernier check-in</th><th>Application</th></tr></thead>
          <tbody>{filtered.map((user) => <tr key={user.id} onClick={() => setSelected(user)} className="cursor-pointer">
            <td><div className="flex min-w-[230px] items-center gap-3"><Initials name={user.name} className={`person-avatar ${user.role === "Famille" ? "family-avatar" : ""}`} /><span className="min-w-0"><strong className="block truncate">{user.name}</strong><small className="mt-0.5 block truncate text-muted">{user.email}</small></span></div></td>
            <td><StatusBadge tone={user.role === "Senior" ? "good" : "rose"}>{user.role}</StatusBadge></td>
            <td><StatusBadge tone={userStatusTone[user.status]}>{user.status}</StatusBadge></td>
            <td>{user.checkin}</td><td>{user.appVersion}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {filtered.length === 0 && <EmptyState>Aucun compte ne correspond à ces filtres.</EmptyState>}
      <div className="mt-4 border-t border-line pt-4 text-xs text-muted">{filtered.length} compte{filtered.length > 1 ? "s" : ""} dans l’extrait de démonstration</div>
    </section>
    {selected && <dialog open className="modal-backdrop" aria-label={`Fiche de ${selected.name}`} onCancel={() => setSelected(null)}><section className="detail-modal">
      <div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><Initials name={selected.name} className="person-avatar large-avatar" /><div><h2 className="text-lg font-semibold">{selected.name}</h2><p className="mt-1 text-sm text-muted">{selected.role} · {selected.city}</p></div></div><button className="icon-button" aria-label="Fermer" onClick={() => setSelected(null)}><X size={17} /></button></div>
      <div className="detail-facts"><div><small>E-mail</small><strong>{selected.email}</strong></div><div><small>Dernière activité</small><strong>{selected.lastActivity}</strong></div><div><small>Dernier check-in</small><strong>{selected.checkin}</strong></div><div><small>Application</small><strong>{selected.appVersion}</strong></div><div className="col-span-2"><small>Comptes liés</small><strong>{selected.linkedUsers.join(", ") || "Aucun compte lié"}</strong></div></div>
      <div className="mt-6 flex flex-wrap justify-end gap-2"><button className="button-secondary" onClick={() => setSelected(null)}>Fermer</button>{selected.status === "Désactivé" ? <button className="button-primary" onClick={() => { onStatusChange(selected.id, "Actif"); setSelected(null); }}>Réactiver le compte</button> : <button className="button-danger" onClick={() => { onStatusChange(selected.id, "Désactivé"); setSelected(null); }}>Désactiver le compte</button>}</div>
      <p className="mt-4 text-[11px] text-muted">Action simulée uniquement en mode démo. Le contenu privé n’est pas accessible depuis cette interface.</p>
    </section></dialog>}
  </>;
}