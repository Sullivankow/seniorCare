import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { UserDetailsDialog } from "../components/users/UserDetailsDialog";
import { UserTable } from "../components/users/UserTable";
import { EmptyState, PageTitle } from "../components/ui";
import { adminApi } from "../services/admin-api";
import type { AdminUser, AdminUserPage } from "../types";

const emptyPage: AdminUserPage = { items: [], total: 0, page: 1, limit: 20, totalPages: 0 };

/** Recherche, pagination serveur et actions de compte restent séparées de la fiche détaillée. */
export function UsersPage() {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(emptyPage);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Called from the detail dialog, which is a true modal (showModal): filters
  // cannot change underneath, so the closure values stay current.
  const load = async (targetPage = page) => {
    setLoading(true); setError("");
    try { setResult(await adminApi.getUsers({ page: targetPage, search: query, role, status })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de charger les comptes."); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError("");
      void adminApi.getUsers({ page, search: query, role, status }).then((data) => { if (active) setResult(data); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger les comptes."); })
        .finally(() => { if (active) setLoading(false); });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [page, query, role, status]);

  const selectUser = async (user: AdminUser) => {
    setError("");
    try { setSelected(await adminApi.getUser(user.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de charger le profil."); }
  };
  const deleteSelected = () => { setSelected(null); void load(); };

  return <>
    <PageTitle eyebrow="Comptes" title="Utilisateurs" description="Recherchez, consultez et gérez les comptes Senior et Famille. Les opérations sensibles révoquent les sessions existantes." />
    {error && <div role="alert" className="mb-4 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-sm text-coral">{error}</div>}
    <section className="panel">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="search-field min-w-[220px] flex-1"><Search size={16} /><input aria-label="Rechercher un utilisateur" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Nom, e-mail ou téléphone" /><button type="button" aria-label="Effacer la recherche" onClick={() => { setQuery(""); setPage(1); }} className={query ? "" : "hidden"}><X size={15} /></button></label>
        <select className="filter-select" aria-label="Filtrer par rôle" value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}><option value="ALL">Tous les rôles</option><option value="SENIOR">Senior</option><option value="FAMILY">Famille</option></select>
        <select className="filter-select" aria-label="Filtrer par statut" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="ALL">Tous les statuts</option><option value="ACTIVE">Actifs</option><option value="NO_NEWS">Sans nouvelles</option><option value="DISABLED">Désactivés</option></select>
      </div>
      {loading ? <div className="py-16 text-center text-sm text-muted">Chargement des comptes…</div> : <>
        <UserTable users={result.items} onSelect={(user) => { void selectUser(user); }} />
        {result.items.length === 0 && <EmptyState>Aucun compte ne correspond à ces filtres.</EmptyState>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
          <span>{result.total.toLocaleString("fr-FR")} compte{result.total === 1 ? "" : "s"} · page {result.totalPages === 0 ? 0 : result.page} sur {result.totalPages}</span>
          <div className="flex gap-2"><button className="button-secondary" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Précédent</button><button className="button-secondary" disabled={page >= result.totalPages || loading} onClick={() => setPage((current) => current + 1)}>Suivant</button></div>
        </div>
      </>}
    </section>
    {selected && <UserDetailsDialog key={selected.id} user={selected} onClose={() => setSelected(null)} onUpdated={(user) => { setSelected(user); void load(); }} onDeleted={deleteSelected} />}
  </>;
}
