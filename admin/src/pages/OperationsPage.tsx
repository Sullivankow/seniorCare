import { useState } from "react";
import { Database, Download, RefreshCw, Server, Smartphone, ToggleLeft } from "lucide-react";
import type { AuditEvent } from "../types";
import { PageTitle, StatusBadge } from "../components/ui";

const services = [
  { icon: Server, title: "Backend", summary: "Version 1.4.2 · en ligne depuis 6 jours", detail: "180 ms de temps de réponse moyen", status: "Opérationnel", tone: "good" },
  { icon: Database, title: "Base de données", summary: "Connexion OK · 1,9 Go", detail: "Sauvegarde réussie à 3 h 00", status: "Opérationnelle", tone: "good" },
  { icon: Smartphone, title: "Notifications push", summary: "1 104 appareils joignables", detail: "2,1 % d’échecs sur 7 jours", status: "À surveiller", tone: "warning" },
] as const;

const appVersions = [
  { label: "1.2.0 · actuelle", percentage: 78 },
  { label: "1.1.3", percentage: 16 },
  { label: "1.0.8 · ancienne", percentage: 6 },
];

const recentEvents = [
  { title: "Échecs push Android 12", detail: "Hier · 14 appareils · ticket n° 127", status: "À surveiller" },
  { title: "Aucune erreur 5xx", detail: "Depuis 6 jours", status: "OK" },
  { title: "Sauvegarde base de données", detail: "Cette nuit à 3 h 00 · réussie", status: "OK" },
];

const notificationOptions = [
  { title: "Ticket prioritaire", description: "Un signalement urgent arrive", enabledByDefault: true },
  { title: "SOS non pris en charge", description: "Aucune famille n'a répondu après 15 minutes", enabledByDefault: true },
  { title: "Pic d'erreurs", description: "Le backend signale des erreurs inhabituelles", enabledByDefault: true },
  { title: "Résumé du matin", description: "Synthèse quotidienne à 8 h", enabledByDefault: false },
];

export function HealthPage({ onRefresh }: Readonly<{ onRefresh: () => void }>) {
  return <>
    <PageTitle eyebrow="Technique" title="Santé du service" description="État synthétique des composants principaux. Les indicateurs sont fictifs en mode démo." action={<button className="button-secondary" onClick={onRefresh}><RefreshCw size={15} /> Actualiser</button>} />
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
      <section className="panel">
        <div className="panel-heading"><div><h2>Versions de l’application</h2><p>Répartition des versions installées</p></div></div>
        {appVersions.map(({ label, percentage }) => (
          <div key={label} className="my-5">
            <div className="mb-2 flex justify-between text-sm"><strong>{label}</strong><span className="text-muted">{percentage} %</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-green" style={{ width: `${percentage}%` }} /></div>
          </div>
        ))}
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Événements récents</h2><p>Journal applicatif sans contenu personnel</p></div><StatusBadge tone="good">Stable</StatusBadge></div>
        <div className="divide-y divide-line">
          {recentEvents.map(({ title, detail, status }) => (
            <div key={title} className="flex items-center justify-between gap-3 py-4">
              <div><strong className="text-sm">{title}</strong><p className="mt-1 text-xs text-muted">{detail}</p></div>
              <StatusBadge tone={status === "OK" ? "good" : "warning"}>{status}</StatusBadge>
            </div>
          ))}
        </div>
      </section>
    </div>
  </>;
}

export function AuditPage({ events }: Readonly<{ events: AuditEvent[] }>) {
  const [filter, setFilter] = useState("Toutes les catégories");
  const categories = ["Toutes les catégories", ...new Set(events.map((event) => event.category))];
  const filtered = events.filter((event) => filter === "Toutes les catégories" || event.category === filter);
  return <>
    <PageTitle eyebrow="Traçabilité" title="Journal d’audit" description="Historique en lecture seule des actions sensibles de l’administrateur. La conservation et les événements réels dépendront du backend." />
    <section className="panel"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{filtered.length} événements</p><select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div><div className="divide-y divide-line">{filtered.map((event) => <article key={event.id} className="flex flex-wrap items-start gap-3 py-4"><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-muted"><ToggleLeft size={16} /></span><div className="min-w-[200px] flex-1"><p className="text-sm font-semibold">{event.description}</p><p className="mt-1 text-xs text-muted">{event.date} · par {event.actor} · <code>{event.action}</code></p></div><StatusBadge tone={event.category === "Accès tracé" ? "warning" : "neutral"}>{event.category}</StatusBadge></article>)}</div></section>
    <p className="mt-4 text-xs text-muted">Les événements de cette maquette sont locaux et ne constituent pas une preuve d’audit.</p>
  </>;
}

export function SettingsPage({ onSaved }: Readonly<{ onSaved: () => void }>) {
  const [watch, setWatch] = useState(24);
  const [concern, setConcern] = useState(48);
  const [enabled, setEnabled] = useState(() => notificationOptions.map((option) => option.enabledByDefault));
  return <>
    <PageTitle eyebrow="Administration" title="Réglages" description="Préférences de veille et notifications. Dans cette première version front, les réglages ne sont pas persistés côté serveur." />
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2"><section className="panel"><div className="panel-heading"><div><h2>Seuils de veille</h2><p>Délais avant la création d’une alerte sans nouvelles</p></div></div>
        <div className="setting-range"><label htmlFor="watch-threshold"><strong>À surveiller après {watch} h</strong><small>Sans check-in enregistré</small></label><input id="watch-threshold" type="range" min="6" max="48" step="2" value={watch} onChange={(event) => setWatch(Number(event.target.value))} /></div>
        <div className="setting-range"><label htmlFor="concern-threshold"><strong>Préoccupant après {concern} h</strong><small>Un suivi plus urgent peut être nécessaire</small></label><input id="concern-threshold" type="range" min="24" max="96" step="4" value={concern} onChange={(event) => setConcern(Number(event.target.value))} /></div>
        <div className="setting-row"><label htmlFor="breakglass-duration"><strong>Durée d’un accès tracé</strong><small>Limite proposée pour un accès exceptionnel</small></label><select id="breakglass-duration" className="filter-select" defaultValue="30 minutes"><option>15 minutes</option><option>30 minutes</option><option>1 heure</option></select></div>
        <button className="button-primary mt-5 w-full sm:w-auto" onClick={onSaved}>Enregistrer les seuils</button></section>
      <section className="panel"><div className="panel-heading"><div><h2>Notifications administrateur</h2><p>Événements nécessitant votre attention</p></div></div>{notificationOptions.map(({ title, description }, index) => <div key={title} className="setting-row"><div id={`notification-${index}`}><strong>{title}</strong><small>{description}</small></div><input className="toggle" type="checkbox" aria-labelledby={`notification-${index}`} checked={enabled[index]} onChange={() => setEnabled((current) => current.map((value, i) => i === index ? !value : value))} /></div>)}</section>
      <section className="panel xl:col-span-2"><div className="panel-heading"><div><h2>Conservation des données</h2><p>Valeurs indicatives à définir et valider côté backend</p></div></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><div className="retention-item"><span>Journal d’audit</span><strong>2 ans</strong></div><div className="retention-item"><span>Tickets support fermés</span><strong>1 an</strong></div><div className="retention-item"><span>Sauvegardes base</span><strong>30 jours</strong></div></div><button className="button-secondary mt-5" onClick={onSaved}><Download size={15} /> Exporter le registre des traitements</button></section>
    </div>
  </>;
}
