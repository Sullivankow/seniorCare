import { Initials, StatusBadge } from "../ui";
import type { AdminUser } from "../../types";

const statusTone = { Actif: "good", "Sans nouvelles": "warning", Désactivé: "neutral" } as const;
const roleTone = { Senior: "good", Famille: "rose" } as const;

export function UserTable({ users, onSelect }: Readonly<{ users: AdminUser[]; onSelect: (user: AdminUser) => void }>) {
  return <div className="overflow-x-auto">
    <table className="data-table"><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>Accès</th><th>Dernier check-in</th><th>Compte créé</th></tr></thead>
      <tbody>{users.map((user) => <tr key={user.id} role="button" aria-label={`Ouvrir la fiche de ${user.name}`} onClick={() => onSelect(user)} className="cursor-pointer" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(user); } }}>
        <td><div className="flex min-w-[230px] items-center gap-3"><Initials name={user.name} className={`person-avatar ${user.role === "Famille" ? "family-avatar" : ""}`} /><span className="min-w-0"><strong className="block truncate">{user.name}</strong><small className="mt-0.5 block truncate text-muted">{user.email}</small></span></div></td>
        <td><StatusBadge tone={roleTone[user.role]}>{user.role}</StatusBadge></td>
        <td><StatusBadge tone={statusTone[user.status]}>{user.status}</StatusBadge></td>
        <td><AccessStatus user={user} /></td>
        <td>{user.checkin === "—" ? "Aucun pointage" : formatDate(user.checkin)}</td>
        <td>{formatDate(user.createdAt, false)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function AccessStatus({ user }: Readonly<{ user: AdminUser }>) {
  if (user.premiumAccess) {
    return <div className="flex min-w-[125px] flex-wrap gap-1.5">
      {user.isBetaTester && <StatusBadge tone="rose">Bêta active</StatusBadge>}
      {user.subscriptionStatus === "ACTIVE" && <StatusBadge tone="good">{planLabel(user.effectivePlan)}</StatusBadge>}
    </div>;
  }
  if (user.betaAccessExpiresAt && new Date(user.betaAccessExpiresAt).getTime() <= Date.now()) {
    return <StatusBadge tone="warning">Bêta expirée</StatusBadge>;
  }
  if (user.subscriptionStatus === "EXPIRED") return <StatusBadge tone="warning">Abonnement expiré</StatusBadge>;
  if (user.subscriptionStatus === "CANCELED") return <StatusBadge tone="neutral">Abonnement résilié</StatusBadge>;
  return <StatusBadge tone="neutral">Gratuit</StatusBadge>;
}

function planLabel(plan: AdminUser["effectivePlan"]) {
  return ({ ESSENTIEL: "Essentiel", FAMILLE: "Famille", FAMILLE_PLUS: "Famille Plus" } as const)[plan] ?? plan;
}

function formatDate(value: string, withTime = true) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fr-FR", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(date);
}
