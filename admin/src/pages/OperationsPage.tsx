import { useState } from "react";
import { Database, RefreshCw, Server, Smartphone, ToggleLeft } from "lucide-react";
import type { AuditEvent } from "../types";
import { PageTitle, StatusBadge } from "../components/ui";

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

export function AuditPage({ events }: Readonly<{ events: AuditEvent[] }>) {
  const [filter, setFilter] = useState("Toutes les catégories");
  const categories = ["Toutes les catégories", ...new Set(events.map((event) => event.category))];
  const filtered = events.filter((event) => filter === "Toutes les catégories" || event.category === filter);
  return <>
    <PageTitle eyebrow="Traçabilité" title="Journal d’audit" description="Historique des actions sensibles conservé par le backend." />
    <section className="panel"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{filtered.length} événements · les 100 plus récents</p><select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div><div className="divide-y divide-line">{filtered.map((event) => <article key={event.id} className="flex flex-wrap items-start gap-3 py-4"><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-muted"><ToggleLeft size={16} /></span><div className="min-w-[200px] flex-1"><p className="text-sm font-semibold">{event.description}</p><p className="mt-1 text-xs text-muted">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.date))} · par {event.actor} · <code>{event.action}</code></p>{event.targetType && <p className="mt-1 text-xs text-muted">Élément : {event.targetType}{event.targetId ? ` · ${event.targetId}` : ""}</p>}{event.details && Object.keys(event.details).length > 0 && <pre className="mt-2 overflow-x-auto rounded-lg bg-canvas p-2 text-xs">{JSON.stringify(event.details, null, 2)}</pre>}</div><StatusBadge tone={event.category === "Accès" ? "warning" : "neutral"}>{event.category}</StatusBadge></article>)}{filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Aucun événement d’audit n’est enregistré par l’API.</p>}</div></section>
  </>;
}

export function SettingsPage() {
  return <>
    <PageTitle eyebrow="Administration" title="Réglages" description="Les paramètres globaux ne sont pas encore pris en charge par l’API." />
    <section className="panel"><h2 className="font-semibold">Configuration indisponible</h2><p className="mt-2 text-sm text-muted">Aucun réglage ne sera appliqué tant que le backend ne proposera pas de stockage et de contrôle d’accès dédiés.</p></section>
  </>;
}
