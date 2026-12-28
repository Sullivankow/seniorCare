import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Database, RefreshCw, Search, Server, Smartphone, ToggleLeft, TriangleAlert } from "lucide-react";
import type { AuditEvent, MonitoringEvent, SystemHealth } from "../types";
import { PageTitle, StatusBadge } from "../components/ui";
import { AUDIT_PAGE_LIMIT } from "../services/admin-api";
import { formatDateTime } from "../utils/format";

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

const bytes = (value: number | null | undefined) => {
  if (value === null || value === undefined) return "Non mesuré";
  if (value < 1024) return `${value} o`;
  const units = ["Kio", "Mio", "Gio", "Tio"];
  let amount = value / 1024;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toFixed(1)} ${units[unit]}`;
};

const duration = (seconds: number) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [days ? `${days} j` : "", hours ? `${hours} h` : "", `${minutes} min`].filter(Boolean).join(" ");
};

const statusLabel: Record<string, string> = {
  operational: "Opérationnel", degraded: "Dégradé", down: "Indisponible", no_devices: "Aucun appareil",
  not_tested: "Pas encore testé", unavailable: "Indisponible", unknown: "Inconnu",
};

const monitoringSourceLabel: Record<string, string> = { backend: "API", mobile: "Mobile", admin: "Console" };

export function HealthPage({ health, events, onRefresh, refreshing = false }: Readonly<{ health: SystemHealth | null; events: MonitoringEvent[]; onRefresh: () => void; refreshing?: boolean }>) {
  const overall = health?.status === "operational" ? "Opérationnel" : health?.status === "degraded" ? "Dégradé" : health?.status === "down" ? "Incident" : "Non vérifié";
  const overallTone = health?.status === "operational" ? "good" : "warning";
  const formatDate = (value: string | null) => formatDateTime(value, "Aucun");
  return <>
    <PageTitle eyebrow="Technique" title="Santé du service" description="Disponibilité, versions, notifications, stockage et incidents techniques." action={<button className="button-secondary" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15} /> {refreshing ? "Actualisation…" : "Actualiser"}</button>} />
    <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3"><div><strong>État global</strong><p className="mt-1 text-xs text-muted">{health ? `Contrôlé le ${formatDate(health.checkedAt)}` : "Aucun contrôle chargé."}</p></div><StatusBadge tone={overallTone}>{overall}</StatusBadge></section>
    {!health ? <section className="panel py-12 text-center text-sm text-muted">Les données de santé ne sont pas disponibles.</section> : <>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <article className="panel"><div className="flex items-start justify-between"><span className="service-icon service-good"><Server size={18} /></span><StatusBadge tone={health.backend.status === "operational" ? "good" : "warning"}>{statusLabel[health.backend.status] ?? health.backend.status}</StatusBadge></div><h2 className="mt-4 font-semibold">Backend</h2><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted">Version</dt><dd className="mt-1 font-medium">{health.backend.version}</dd></div><div><dt className="text-xs text-muted">Node.js</dt><dd className="mt-1 font-medium">{health.backend.nodeVersion}</dd></div><div><dt className="text-xs text-muted">Uptime depuis démarrage</dt><dd className="mt-1 font-medium">{duration(health.backend.uptimeSeconds)}</dd></div><div><dt className="text-xs text-muted">Mémoire processus</dt><dd className="mt-1 font-medium">{bytes(health.backend.memoryRssBytes)} RSS</dd></div><div><dt className="text-xs text-muted">Tas JavaScript</dt><dd className="mt-1 font-medium">{bytes(health.backend.heapUsedBytes)}</dd></div></dl></article>
        <article className="panel"><div className="flex items-start justify-between"><span className="service-icon service-good"><Database size={18} /></span><StatusBadge tone={health.database.status === "operational" ? "good" : "warning"}>{statusLabel[health.database.status] ?? health.database.status}</StatusBadge></div><h2 className="mt-4 font-semibold">Base de données</h2><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted">PostgreSQL</dt><dd className="mt-1 font-medium">{health.database.version ?? "Indisponible"}</dd></div><div><dt className="text-xs text-muted">Réponse</dt><dd className="mt-1 font-medium">{health.database.responseTimeMs === null ? "—" : `${health.database.responseTimeMs} ms`}</dd></div><div><dt className="text-xs text-muted">Base utilisée</dt><dd className="mt-1 font-medium">{bytes(health.database.sizeBytes)}</dd></div></dl>{health.database.error && <p className="mt-3 text-xs text-coral">{health.database.error}</p>}</article>
        <article className="panel"><div className="flex items-start justify-between"><span className="service-icon service-warn"><Smartphone size={18} /></span><StatusBadge tone={health.mobile.configuredVersion ? "good" : "warning"}>{health.mobile.configuredVersion ? "Version de référence" : "À configurer"}</StatusBadge></div><h2 className="mt-4 font-semibold">Application mobile</h2><p className="mt-3 text-xs text-muted">Version déclarée · source : {health.mobile.source}</p><p className="mt-1 text-lg font-semibold">{health.mobile.configuredVersion ?? "Non renseignée"}</p><p className="mt-2 text-xs text-muted">MOBILE_APP_VERSION peut surcharger mobile/app.json au déploiement. L’API ne reçoit pas encore la version réellement installée sur chaque appareil.</p></article>
      </section>
      <section className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article className="panel"><div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Livraison</p><h2 className="mt-1 font-semibold">Notifications push</h2></div><StatusBadge tone={health.push.status === "operational" ? "good" : "warning"}>{statusLabel[health.push.status] ?? health.push.status}</StatusBadge></div><p className="mt-2 text-xs text-muted">Expo Push · compteurs depuis le démarrage de cette instance</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><div><dt className="text-xs text-muted">Appareils inscrits</dt><dd className="mt-1 font-semibold">{health.push.registeredDevices}</dd></div><div><dt className="text-xs text-muted">Tentatives</dt><dd className="mt-1 font-semibold">{health.push.attempts}</dd></div><div><dt className="text-xs text-muted">Acceptées par Expo</dt><dd className="mt-1 font-semibold">{health.push.delivered}</dd></div><div><dt className="text-xs text-muted">Échecs</dt><dd className="mt-1 font-semibold">{health.push.failed}</dd></div></dl><div className="mt-4 space-y-1 text-xs text-muted"><p>Dernier jeton inscrit : {formatDate(health.push.lastRegisteredAt)}</p><p>Dernière tentative : {formatDate(health.push.lastAttemptAt)}</p><p>Dernier envoi accepté : {formatDate(health.push.lastSuccessAt)}</p><p>Dernier échec : {formatDate(health.push.lastFailureAt)}</p>{health.push.lastError && <p className="text-coral">Détail du dernier échec : {health.push.lastError}</p>}</div></article>
        <article className="panel"><div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Fichiers</p><h2 className="mt-1 font-semibold">Stockage</h2></div><StatusBadge tone="neutral">{health.storage.driver === "s3" ? "S3" : "Local"}</StatusBadge></div><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted">Médias répertoriés</dt><dd className="mt-1 font-semibold">{health.storage.mediaObjects ?? "—"}</dd></div><div><dt className="text-xs text-muted">Taille connue des médias</dt><dd className="mt-1 font-semibold">{bytes(health.storage.trackedMediaBytes)}</dd></div><div><dt className="text-xs text-muted">Base PostgreSQL</dt><dd className="mt-1 font-semibold">{bytes(health.storage.databaseBytes)}</dd></div>{health.storage.filesystem && <><div><dt className="text-xs text-muted">Volume backend utilisé</dt><dd className="mt-1 font-semibold">{bytes(health.storage.filesystem.usedBytes)} / {bytes(health.storage.filesystem.totalBytes)} ({health.storage.filesystem.usedPercent} %)</dd></div><div><dt className="text-xs text-muted">Disponible</dt><dd className="mt-1 font-semibold">{bytes(health.storage.filesystem.availableBytes)}</dd></div></>}</dl><p className="mt-3 text-xs text-muted">La taille média provient des métadonnées en base; portraits non dimensionnés exclus. {health.storage.driver === "s3" ? "Pour S3, l’occupation réelle du bucket nécessite une métrique côté fournisseur." : "Le volume correspond au disque qui héberge le backend."}</p></article>
      </section>
      <section className="panel mt-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">Supervision</p><h2 className="mt-1 flex items-center gap-2 font-semibold"><TriangleAlert size={16} /> Alertes techniques</h2></div><StatusBadge tone={health.errors.last15Min >= 5 ? "danger" : health.errors.last24h > 0 ? "warning" : "good"}>{health.errors.last15Min} erreur{health.errors.last15Min > 1 ? "s" : ""} · 15 min — {health.errors.last24h} · 24 h</StatusBadge></div><p className="mt-1 text-xs text-muted">Erreurs serveur persistées (5xx), conservées après redémarrage. Le détail complet (pile d’appels, contexte) est dans Sentry quand il est configuré.</p><div className="mt-4 divide-y divide-line">{events.map((event) => <article key={event.id} className="flex flex-wrap items-start gap-3 py-3"><StatusBadge tone={event.level === "error" ? "danger" : "warning"}>{event.level === "error" ? "Erreur" : "Avertissement"}</StatusBadge><time className="min-w-36 text-xs text-muted">{formatDateTime(event.createdAt)}</time><div className="min-w-[220px] flex-1"><p className="text-xs text-muted">{event.kind} · {monitoringSourceLabel[event.source] ?? event.source}</p><p className="break-words text-sm">{event.message}</p></div></article>)}{events.length === 0 && <p className="py-8 text-center text-sm text-muted">Aucune erreur technique enregistrée.</p>}</div></section>
      <section className="panel mt-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">Collecte locale</p><h2 className="mt-1 font-semibold">Logs techniques récents</h2></div><span className="text-xs text-muted">{health.logs.items.length} / {health.logs.limit} · {health.logs.source}</span></div><p className="mt-1 text-xs text-muted">Avertissements et erreurs depuis le démarrage du processus. Les e-mails et jetons sont masqués; les logs disparaissent au redémarrage.</p><div className="mt-4 divide-y divide-line">{health.logs.items.map((log, index) => <article key={`${log.timestamp}-${index}`} className="flex flex-wrap items-start gap-3 py-3"><StatusBadge tone={log.level === "error" ? "danger" : "warning"}>{log.level === "error" ? "Erreur" : "Avertissement"}</StatusBadge><time className="min-w-36 text-xs text-muted">{formatDateTime(log.timestamp)}</time><p className="min-w-[220px] flex-1 break-words text-sm">{log.message}</p></article>)}{health.logs.items.length === 0 && <p className="py-8 text-center text-sm text-muted">Aucun avertissement ni erreur récent.</p>}</div></section>
    </>}
  </>;
}

export function AuditPage({ events, onSearch }: Readonly<{ events: AuditEvent[]; onSearch: (search: string, page: number) => Promise<{ items: AuditEvent[]; total: number }> }>) {
  const [filter, setFilter] = useState("Toutes les catégories");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(events.length);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  // The embedded events render instantly; this pass only refreshes the total count.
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{total} événements correspondants · page {page}</p><div className="flex gap-2"><button className="button-secondary" disabled={searching || page <= 1} onClick={() => { void changePage(page - 1); }}>Précédent</button><button className="button-secondary" disabled={searching || page * AUDIT_PAGE_LIMIT >= total} onClick={() => { void changePage(page + 1); }}>Suivant</button></div></div>
      {error && <p role="alert" className="mb-3 text-sm text-coral">{error}</p>}
      <div className="divide-y divide-line">{filtered.map((event) => {
        const detailRows = event.details ? getAuditDetailRows(event.details) : [];
        return <article key={event.id} className="flex flex-wrap items-start gap-3 py-4"><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-muted"><ToggleLeft size={16} /></span><div className="min-w-[200px] flex-1"><p className="text-sm font-semibold">{event.description}</p><p className="mt-1 text-xs text-muted">{formatDateTime(event.date)} · par {event.actor}{event.actorEmail ? ` (${event.actorEmail})` : ""} · <code>{event.action}</code></p>{event.accountName && <p className="mt-1 text-xs text-muted">Compte concerné : {event.accountName}{event.accountEmail ? ` · ${event.accountEmail}` : ""}</p>}{event.targetType && <p className="mt-1 text-xs text-muted">Élément : {event.targetType}{event.targetId ? ` · ${event.targetId}` : ""}</p>}{detailRows.length > 0 && <dl className="mt-3 grid gap-2 rounded-lg bg-canvas p-3 text-xs sm:grid-cols-2">{detailRows.map((row) => <div key={row.label} className="min-w-0"><dt className="font-semibold text-muted">{row.label}</dt><dd className="mt-0.5 break-words">{row.value}</dd></div>)}</dl>}</div><StatusBadge tone={event.category === "Accès" ? "warning" : "neutral"}>{event.category}</StatusBadge></article>;
      })}{filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Aucun événement ne correspond à ces filtres.</p>}</div>
    </section>
  </>;
}

