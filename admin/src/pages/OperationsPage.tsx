import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Database, RefreshCw, Search, Server, Smartphone, ToggleLeft } from "lucide-react";
import type { AuditEvent } from "../types";
import { PageTitle, StatusBadge } from "../components/ui";

const auditFieldLabels: Record<string, string> = {
  fullName: "Nom complet", email: "E-mail", phone: "Téléphone", role: "Rôle",
  isActive: "État du compte", status: "Statut", before: "Avant", after: "Après",
};

function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Non renseigné";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (value === "SENIOR") return "Senior";
  if (value === "FAMILY") return "Famille";
  if (value === "ADMIN") return "Administrateur";
  return typeof value === "string" || typeof value === "number" ? String(value) : JSON.stringify(value);
}

function getAuditDetailRows(details: Record<string, unknown>) {
  const before = details.before;
  const after = details.after;
  if (before && after && typeof before === "object" && typeof after === "object") {
    const oldValues = before as Record<string, unknown>;
    const newValues = after as Record<string, unknown>;
    return [...new Set([...Object.keys(oldValues), ...Object.keys(newValues)])]
      .filter((key) => JSON.stringify(oldValues[key]) !== JSON.stringify(newValues[key]))
      .map((key) => ({
        label: auditFieldLabels[key] ?? key,
        value: `${formatAuditValue(oldValues[key])} → ${formatAuditValue(newValues[key])}`,
      }));
  }
  return Object.entries(details).map(([key, value]) => ({
    label: auditFieldLabels[key] ?? key,
    value: formatAuditValue(value),
  }));
}

export function HealthPage({ health, onRefresh }: Readonly<{ health: { backend: string; database: string; push: string } | null; onRefresh: () => void }>) {
  const services: { icon: typeof Server; title: string; summary: string; detail: string; status: string; tone: "good" | "warning" }[] = [
    { icon: Server, title: "Backend", summary: health?.backend ?? "État non vérifié", detail: "API SeniorCare", status: health?.backend ?? "Inconnu", tone: health?.backend === "En ligne" ? "good" : "warning" },
    { icon: Database, title: "Base de données", summary: health?.database ?? "État non vérifié", detail: "Connexion PostgreSQL", status: health?.database ?? "Inconnu", tone: health?.database === "Opérationnelle" ? "good" : "warning" },
    { icon: Smartphone, title: "Notifications push", summary: health?.push ?? "État non vérifié", detail: "Configuration du service push", status: health?.push ?? "Inconnu", tone: health?.push === "Opérationnel" ? "good" : "warning" },
  ];
  return <>
    <PageTitle eyebrow="Technique" title="Santé du service" description="État renvoyé par les contrôles de disponibilité de l’API." action={<button className="button-secondary" onClick={onRefresh}><RefreshCw size={15} /> Actualiser</button>} />
    <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {services.map(({ icon: Icon, title, summary, detail, status, tone }) => (
        <article key={title} className="panel">
          <div className="flex items-start justify-between"><span className="service-icon service-good"><Icon size={18} /></span><StatusBadge tone={tone}>{status}</StatusBadge></div>
          <h2 className="mt-5 font-semibold">{title}</h2>
          <p className="mt-2 text-sm text-muted">{summary}</p>
          <p className="mt-1 text-sm text-muted">{detail}</p>
        </article>
      ))}
    </section>
    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="panel lg:col-span-2"><h2 className="font-semibold">Télémétrie complémentaire</h2><p className="mt-2 text-sm text-muted">Les versions installées, sauvegardes et journaux techniques ne sont pas collectés par l’API à ce jour.</p></section>
    </div>
  </>;
}

export function AuditPage({ events, onSearch }: Readonly<{ events: AuditEvent[]; onSearch: (search: string, page: number) => Promise<{ items: AuditEvent[]; total: number }> }>) {
  const [filter, setFilter] = useState("Toutes les catégories");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(events.length);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void onSearch("", 1).then((result) => {
      if (active) setTotal(result.total);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Le journal n’a pas pu être actualisé.");
    });
    return () => { active = false; };
  }, [onSearch]);
  const categories = ["Toutes les catégories", ...new Set(events.map((event) => event.category))];
  const filtered = events.filter((event) => filter === "Toutes les catégories" || event.category === filter);
  const submitSearch = async (event: FormEvent) => {
    event.preventDefault();
    setSearching(true);
    setError("");
    try {
      const result = await onSearch(query.trim(), 1);
      setPage(1);
      setTotal(result.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La recherche du journal a échoué.");
    } finally { setSearching(false); }
  };
  const changePage = async (nextPage: number) => {
    setSearching(true);
    setError("");
    try {
      const result = await onSearch(query.trim(), nextPage);
      setPage(nextPage);
      setTotal(result.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Le chargement du journal a échoué.");
    } finally { setSearching(false); }
  };
  return <>
    <PageTitle eyebrow="Traçabilité" title="Journal d’audit" description="Connexions et actions sensibles des comptes senior, famille et administrateur." />
    <section className="panel">
      <form className="mb-5 flex flex-wrap gap-3" onSubmit={(event) => { void submitSearch(event); }}>
        <label className="sr-only" htmlFor="audit-search">Rechercher un utilisateur ou une action</label>
        <input id="audit-search" className="filter-select min-w-[240px] flex-1" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, e-mail, identifiant ou action" />
        <button className="button-secondary" type="submit" disabled={searching}><Search size={15} /> Rechercher</button>
        <select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrer par catégorie">{categories.map((category) => <option key={category}>{category}</option>)}</select>
      </form>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{total} événements correspondants · page {page}</p><div className="flex gap-2"><button className="button-secondary" disabled={searching || page <= 1} onClick={() => { void changePage(page - 1); }}>Précédent</button><button className="button-secondary" disabled={searching || page * 100 >= total} onClick={() => { void changePage(page + 1); }}>Suivant</button></div></div>
      {error && <p role="alert" className="mb-3 text-sm text-coral">{error}</p>}
      <div className="divide-y divide-line">{filtered.map((event) => {
        const detailRows = event.details ? getAuditDetailRows(event.details) : [];
        return <article key={event.id} className="flex flex-wrap items-start gap-3 py-4"><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-muted"><ToggleLeft size={16} /></span><div className="min-w-[200px] flex-1"><p className="text-sm font-semibold">{event.description}</p><p className="mt-1 text-xs text-muted">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.date))} · par {event.actor}{event.actorEmail ? ` (${event.actorEmail})` : ""} · <code>{event.action}</code></p>{event.accountName && <p className="mt-1 text-xs text-muted">Compte concerné : {event.accountName}{event.accountEmail ? ` · ${event.accountEmail}` : ""}</p>}{event.targetType && <p className="mt-1 text-xs text-muted">Élément : {event.targetType}{event.targetId ? ` · ${event.targetId}` : ""}</p>}{detailRows.length > 0 && <dl className="mt-3 grid gap-2 rounded-lg bg-canvas p-3 text-xs sm:grid-cols-2">{detailRows.map((row) => <div key={row.label} className="min-w-0"><dt className="font-semibold text-muted">{row.label}</dt><dd className="mt-0.5 break-words">{row.value}</dd></div>)}</dl>}</div><StatusBadge tone={event.category === "Accès" ? "warning" : "neutral"}>{event.category}</StatusBadge></article>;
      })}{filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Aucun événement ne correspond à ces filtres.</p>}</div>
    </section>
  </>;
}

export function SettingsPage() {
  return <>
    <PageTitle eyebrow="Administration" title="Réglages" description="Les paramètres globaux ne sont pas encore pris en charge par l’API." />
    <section className="panel"><h2 className="font-semibold">Configuration indisponible</h2><p className="mt-2 text-sm text-muted">Aucun réglage ne sera appliqué tant que le backend ne proposera pas de stockage et de contrôle d’accès dédiés.</p></section>
  </>;
}
