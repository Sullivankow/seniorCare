import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, HeartPulse, ShieldCheck } from "lucide-react";
import { AdminShell } from "./components/AdminShell";
import { adminApi } from "./services/admin-api";
import type { DashboardData, Screen, TicketStatus } from "./types";

const emptyData: DashboardData = { users: [], tickets: [], alerts: [], audit: [] };
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const UsersPage = lazy(() => import("./pages/UsersPage").then((module) => ({ default: module.UsersPage })));
const SupportPage = lazy(() => import("./pages/SupportPage").then((module) => ({ default: module.SupportPage })));
const AlertsPage = lazy(() => import("./pages/AlertsPage").then((module) => ({ default: module.AlertsPage })));
const HealthPage = lazy(() => import("./pages/OperationsPage").then((module) => ({ default: module.HealthPage })));
const AuditPage = lazy(() => import("./pages/OperationsPage").then((module) => ({ default: module.AuditPage })));
const SettingsPage = lazy(() => import("./pages/OperationsPage").then((module) => ({ default: module.SettingsPage })));

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [screen, setScreen] = useState<Screen>("overview");
  const [focusedTicketId, setFocusedTicketId] = useState<number | null>(null);
  const [data, setData] = useState(emptyData);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    setLoading(true);
    adminApi.getDashboard().then((result) => { if (active) setData(result); }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger les données administrateur.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authenticated]);

  const signIn = async (formData: FormData) => {
    setError("");
    if (!adminApi.isApiMode) { setAuthenticated(true); return; }
    setLoading(true);
    try {
      const email = formData.get("email");
      const password = formData.get("password");
      if (typeof email !== "string" || typeof password !== "string") throw new Error("Adresse e-mail ou mot de passe manquant.");
      await adminApi.login(email, password);
      setAuthenticated(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Connexion impossible.");
    } finally { setLoading(false); }
  };

  const signOut = () => { adminApi.logout(); setAuthenticated(false); setData(emptyData); setScreen("overview"); };
  const replyToTicket = (ticketId: number, message: string, status: TicketStatus) => {
    setData((current) => ({
      ...current,
      tickets: current.tickets.map((ticket) => ticket.id !== ticketId ? ticket : {
        ...ticket,
        status,
        messages: message ? [...ticket.messages, { author: "Sullivan · support SeniorCare", body: message, fromAdmin: true }] : ticket.messages,
      }),
      audit: message ? [{ id: `local-${Date.now()}`, date: "À l’instant", action: "ticket.reply", description: `Réponse au ticket n° ${ticketId}`, actor: "Sullivan", category: "Support" }, ...current.audit] : current.audit,
    }));
  };
  const updateUserStatus = (id: string, status: DashboardData["users"][number]["status"]) => setData((current) => ({ ...current, users: current.users.map((user) => user.id === id ? { ...user, status } : user) }));

  if (!authenticated) return <LoginScreen onSubmit={signIn} loading={loading} error={error} />;

  return <AdminShell screen={screen} setScreen={setScreen} openTickets={data.tickets.filter((ticket) => ticket.status !== "Résolu").length} onLogout={signOut}>
    {error && <div className="mb-5 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-sm text-coral">{error}</div>}
    {notice && <div role="status" className="mb-5 rounded-xl border border-amber/20 bg-amber/5 px-4 py-3 text-sm text-amber">{notice}</div>}
    {loading ? <div className="panel py-16 text-center text-sm text-muted">Chargement des données…</div> : <Suspense fallback={<div className="panel py-16 text-center text-sm text-muted">Chargement de l’écran…</div>}>
      {screen === "overview" && <DashboardPage users={data.users} tickets={data.tickets} alerts={data.alerts} setScreen={setScreen} selectTicket={(id) => { setFocusedTicketId(id); setScreen("support"); }} />}
      {screen === "users" && <UsersPage users={data.users} onStatusChange={updateUserStatus} />}
      {screen === "support" && <SupportPage tickets={data.tickets} users={data.users} onReply={replyToTicket} initialTicketId={focusedTicketId} onCloseTicket={() => setFocusedTicketId(null)} />}
      {screen === "alerts" && <AlertsPage alerts={data.alerts} />}
      {screen === "health" && <HealthPage onRefresh={() => setNotice("État actualisé (données de démonstration).") } />}
      {screen === "audit" && <AuditPage events={data.audit} />}
      {screen === "settings" && <SettingsPage onSaved={() => setNotice("Réglage simulé : aucune donnée n’a été envoyée.")} />}
    </Suspense>}
  </AdminShell>;
}

function LoginScreen({ onSubmit, loading, error }: Readonly<{ onSubmit: (data: FormData) => void; loading: boolean; error: string }>) {
  return <main className="login-screen">
    <section className="login-panel">
      <div className="flex items-center gap-3"><div className="brand-mark login-mark"><HeartPulse size={23} /></div><div><p className="text-lg font-bold">SeniorCare</p><p className="text-xs text-muted">Administration</p></div></div>
      <div className="mt-10"><p className="eyebrow">Espace sécurisé</p><h1 className="mt-2 text-[28px] font-semibold tracking-[-0.035em]">Bonjour Sullivan</h1><p className="mt-3 text-sm leading-6 text-muted">Connectez-vous au poste de contrôle de SeniorCare.</p></div>
      {adminApi.isApiMode ? <form action={(formData) => onSubmit(formData)} className="mt-7 space-y-4"><label className="form-label">Adresse e-mail administrateur<input name="email" type="email" autoComplete="username" required placeholder="admin@seniorcare.fr" /></label><label className="form-label">Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label><button className="button-primary w-full" type="submit" disabled={loading}>{loading ? "Connexion…" : "Se connecter"}<ArrowRight size={16} /></button></form> : <button className="button-primary mt-7 w-full" onClick={() => onSubmit(new FormData())}>Entrer dans la démo <ArrowRight size={16} /></button>}
      {error && <p className="mt-4 rounded-lg bg-coral/10 p-3 text-sm text-coral">{error}</p>}
      <div className="mt-6 flex gap-3 rounded-xl bg-green/8 p-4"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-green" /><p className="text-xs leading-5 text-muted">{adminApi.isApiMode ? "Authentification via l’API administrateur. Les accès doivent être réservés aux rôles autorisés." : "Maquette interactive · données fictives · aucune action n’est envoyée au serveur."}</p></div>
      <p className="mt-6 text-center text-[11px] text-muted">Console d’administration · SeniorCare</p>
    </section>
    <aside className="login-aside"><div className="login-aside-content"><span className="eyebrow text-white/60">Accompagnement au quotidien</span><h2>La tranquillité d’esprit, en un regard.</h2><p>Une vue claire sur l’activité, le support et le bon fonctionnement du service.</p><div className="login-aside-stat"><span className="grid size-10 place-items-center rounded-xl bg-white/10"><HeartPulse size={19} /></span><span><strong>SeniorCare</strong><small>Console de pilotage</small></span></div></div></aside>
  </main>;
}