import { useMemo } from "react";
import { Activity, ArrowRight, BellRing, Check, CircleAlert, HeartPulse, RefreshCw, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdminAlert, AdminUser, Screen, SupportTicket, SystemHealth } from "../types";
import { Initials, MetricCard, PageTitle, StatusBadge } from "../components/ui";
import { formatDateTime, openTickets as selectOpenTickets, POLL_INTERVAL_SECONDS } from "../utils/format";

interface DashboardPageProps {
  readonly users: AdminUser[];
  readonly tickets: SupportTicket[];
  readonly alerts: AdminAlert[];
  readonly activity: { day: string; users: number; checkins: number }[];
  readonly metrics: { seniors: number; family: number; totalUsers: number; signupsToday: number; checkinsToday: number; alertsToday: number; alertsWeek: number };
  readonly health: SystemHealth | null;
  readonly refreshing: boolean;
  readonly refresh: () => void;
  readonly adminName: string;
  readonly setScreen: (screen: Screen) => void;
  readonly selectTicket: (id: string) => void;
}

export function DashboardPage({ users, tickets, alerts, activity, metrics, health, refreshing, refresh, adminName, setScreen, selectTicket }: Readonly<DashboardPageProps>) {
  const pendingTickets = useMemo(() => selectOpenTickets(tickets), [tickets]);
  const seniors = metrics.seniors;
  const familyMembers = metrics.family;
  const recentTickets = pendingTickets.slice(0, 4);
  const currentDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const serviceLabel = (status?: string) => ({ operational: "Opérationnel", degraded: "Dégradé", down: "Indisponible", no_devices: "Aucun appareil", not_tested: "Pas encore testé", unavailable: "Indisponible" }[status ?? ""] ?? "Inconnu");
  return (
    <>
      <PageTitle eyebrow={currentDate} title={`Bonjour ${adminName.split(" ")[0]}`} description={`Activité réelle des comptes, pointages et alertes enregistrés dans Izivey. Actualisation automatique toutes les ${POLL_INTERVAL_SECONDS} secondes.`} action={<div className="flex gap-2"><button className="button-secondary" onClick={refresh} disabled={refreshing}><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Actualiser</button><button className="button-secondary" onClick={() => setScreen("users")}><Users size={16} /> Utilisateurs</button></div>} />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Comptes utilisateurs" value={metrics.totalUsers.toLocaleString("fr-FR")} note={`${seniors} seniors · ${familyMembers} proches`} icon={<Users size={18} />} tone="icon-teal" />
        <MetricCard label="Inscriptions aujourd'hui" value={metrics.signupsToday.toLocaleString("fr-FR")} note="Comptes créés aujourd’hui" icon={<Activity size={18} />} tone="icon-blue" />
        <MetricCard label="Check-ins du jour" value={metrics.checkinsToday.toLocaleString("fr-FR")} note="Pointages enregistrés aujourd’hui" icon={<Check size={18} />} tone="icon-green" />
        <MetricCard label="SOS · 7 jours" value={metrics.alertsWeek.toLocaleString("fr-FR")} note={`${metrics.alertsToday} aujourd’hui`} icon={<BellRing size={18} />} tone="icon-amber" />
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)]">
        <article className="panel min-w-0">
          <div className="panel-heading"><div><h2>Activité de la plateforme</h2><p>Inscriptions et check-ins · 30 derniers jours</p></div><span className="period-select">30 derniers jours</span></div>
          <div className="h-[270px] w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                <defs><linearGradient id="checkinFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2c826b" stopOpacity={0.18} /><stop offset="100%" stopColor="#2c826b" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#e9eeea" strokeDasharray="3 4" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#87938d", fontSize: 11 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#87938d", fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e4e9e4", fontSize: 12 }} />
                <Area type="monotone" dataKey="checkins" name="Check-ins" stroke="#2c826b" strokeWidth={2.5} fill="url(#checkinFill)" />
                <Area type="monotone" dataKey="users" name="Inscriptions" stroke="#477eaa" strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-5 text-xs text-muted"><span className="flex items-center gap-2"><i className="legend-dot bg-green" />Check-ins</span><span className="flex items-center gap-2"><i className="legend-dot bg-blue" />Inscriptions</span></div>
        </article>

        <article className="panel">
          {/* Tickets ouverts + alertes préoccupantes : tout ce qui attend un suivi humain. */}
          <div className="panel-heading"><div><h2>À traiter</h2><p>Signalements et alertes nécessitant un suivi</p></div><span className="count-badge">{pendingTickets.length + alerts.filter((alert) => alert.severity === "Préoccupant").length}</span></div>
          <div className="divide-y divide-line">
            {recentTickets.slice(0, 3).map((ticket) => {
              const user = users.find((item) => item.id === ticket.userId);
              return <button key={ticket.id} className="activity-row" onClick={() => selectTicket(ticket.id)}><Initials name={ticket.creatorName ?? user?.name ?? "SC"} className="person-avatar" /><span className="min-w-0 flex-1 text-left"><span className="block truncate text-[13px] font-semibold">{ticket.subject}</span><span className="mt-1 block text-xs text-muted">{ticket.creatorName ?? user?.name} · {formatDateTime(ticket.createdAt)}</span></span><StatusBadge tone={ticket.priority === "Prioritaire" ? "danger" : "warning"}>{ticket.priority}</StatusBadge></button>;
            })}
            {alerts.filter((alert) => alert.severity === "Préoccupant").slice(0, 1).map((alert) => <button key={alert.id} className="activity-row" onClick={() => setScreen("alerts")}><span className="grid size-9 place-items-center rounded-full bg-amber/10 text-amber"><CircleAlert size={17} /></span><span className="min-w-0 flex-1 text-left"><span className="block text-[13px] font-semibold">{alert.type} · {alert.person}</span><span className="mt-1 block text-xs text-muted">{alert.date}</span></span><StatusBadge tone="warning">À vérifier</StatusBadge></button>)}
          </div>
          <button className="button-link mt-3" onClick={() => setScreen("support")}>Voir tous les tickets <ArrowRight size={15} /></button>
        </article>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <button className="service-card" onClick={() => setScreen("health")}><span className="service-icon service-good"><HeartPulse size={18} /></span><span className="min-w-0 flex-1 text-left"><strong>Backend</strong><small>Version {health?.backend.version ?? "inconnue"}</small></span><StatusBadge tone={health?.backend.status === "operational" ? "good" : "warning"}>{health ? serviceLabel(health.backend.status) : "Inconnu"}</StatusBadge></button>
        <button className="service-card" onClick={() => setScreen("health")}><span className="service-icon service-good"><Activity size={18} /></span><span className="min-w-0 flex-1 text-left"><strong>Base de données</strong><small>{health?.database.responseTimeMs === null || health?.database.responseTimeMs === undefined ? "Connexion PostgreSQL" : `Réponse ${health.database.responseTimeMs} ms`}</small></span><StatusBadge tone={health?.database.status === "operational" ? "good" : "warning"}>{health ? serviceLabel(health.database.status) : "Inconnue"}</StatusBadge></button>
        <button className="service-card" onClick={() => setScreen("health")}><span className="service-icon service-warn"><BellRing size={18} /></span><span className="min-w-0 flex-1 text-left"><strong>Notifications push</strong><small>{health ? `${health.push.registeredDevices} appareil(s) inscrit(s)` : "État renvoyé par l’API"}</small></span><StatusBadge tone={health?.push.status === "operational" ? "good" : "warning"}>{health ? serviceLabel(health.push.status) : "Inconnu"}</StatusBadge></button>
      </section>
      <p className="mt-5 text-xs text-muted">Vue synthétique · données chargées depuis l’API Izivey</p>
    </>
  );
}
