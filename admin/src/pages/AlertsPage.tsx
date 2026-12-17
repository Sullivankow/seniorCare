import { useMemo, useState } from "react";
import { ArrowUpRight, MapPinOff } from "lucide-react";
import type { AdminAlert } from "../types";
import { PageTitle, StatusBadge } from "../components/ui";

const toneBySeverity = { Urgent: "danger", Préoccupant: "warning", "À surveiller": "warning", Serein: "good" } as const;

const alertSymbolTone = { Urgent: "alert-danger", Préoccupant: "alert-warn", "À surveiller": "alert-warn", Serein: "alert-good" } as const;

export function AlertsPage({ alerts }: Readonly<{ alerts: AdminAlert[] }>) {
  const [filter, setFilter] = useState("Tous");
  const filters = ["Tous", "Urgent", "Préoccupant", "À surveiller", "Serein"];
  const list = useMemo(() => alerts.filter((alert) => filter === "Tous" || alert.severity === filter), [alerts, filter]);
  return <>
    <PageTitle eyebrow="Veille" title="Alertes" description="Historique des SOS enregistrés dans SeniorCare. Les données de localisation restent masquées dans la console." action={<div className="rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">{alerts.filter((alert) => alert.severity === "Urgent").length} SOS actifs</div>} />
    <div className="mb-4 flex gap-2 overflow-x-auto pb-2">{filters.map((item) => <button key={item} className={`filter-chip ${filter === item ? "filter-chip-active" : ""}`} onClick={() => setFilter(item)}>{item}</button>)}</div>
    <section className="panel divide-y divide-line p-2 sm:px-5">{list.map((alert) => <article key={alert.id} className="flex flex-wrap items-center gap-3 py-4 sm:gap-4"><span className={`alert-symbol ${alertSymbolTone[alert.severity]}`}><MapPinOff size={17} /></span><div className="min-w-[180px] flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold">{alert.type} · {alert.person}</h2><StatusBadge tone={toneBySeverity[alert.severity]}>{alert.severity}</StatusBadge></div><p className="mt-1 text-xs text-muted">{alert.date} · {alert.outcome}</p><p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{alert.detail}</p></div><button className="icon-button ml-auto" aria-label={`Détails de ${alert.type}`} onClick={() => window.alert(`${alert.type}\n${alert.detail}\n\n${alert.outcome}`)}><ArrowUpRight size={16} /></button></article>)}</section>
    <p className="mt-4 text-xs text-muted">Les coordonnées GPS des SOS ne sont pas exposées dans l’espace admin.</p>
  </>;
}
