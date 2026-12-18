import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { LoginScreen } from "./components/LoginScreen";
import { AdminShell } from "./components/AdminShell";
import { AdminApiError, adminApi } from "./services/admin-api";
import type { DashboardData, Screen, SystemHealth, TicketStatus } from "./types";

const emptyData: DashboardData = { users: [], tickets: [], alerts: [], audit: [], activity: [], metrics: { seniors: 0, family: 0, totalUsers: 0, signupsToday: 0, checkinsToday: 0, alertsToday: 0, alertsWeek: 0 } };
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const UsersPage = lazy(() => import("./pages/UsersPage").then((module) => ({ default: module.UsersPage })));
const SupportPage = lazy(() => import("./pages/SupportPage").then((module) => ({ default: module.SupportPage })));
const AlertsPage = lazy(() => import("./pages/AlertsPage").then((module) => ({ default: module.AlertsPage })));
const HealthPage = lazy(() => import("./pages/OperationsPage").then((module) => ({ default: module.HealthPage })));
const AuditPage = lazy(() => import("./pages/OperationsPage").then((module) => ({ default: module.AuditPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((module) => ({ default: module.SettingsPage })));
const FutureAdminPage = lazy(() => import("./pages/FutureAdminPage").then((module) => ({ default: module.FutureAdminPage })));

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshingDashboard, setRefreshingDashboard] = useState(false);
  const [error, setError] = useState("");
  const [loginRetryUntil, setLoginRetryUntil] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [screen, setScreen] = useState<Screen>("overview");
  const [focusedTicketId, setFocusedTicketId] = useState<string | null>(null);
  const [data, setData] = useState(emptyData);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [refreshingHealth, setRefreshingHealth] = useState(false);

  useEffect(() => {
    setAuthenticated(adminApi.restoreSession());
    setSessionReady(true);
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    setLoading(true);
    Promise.all([adminApi.getDashboard(), adminApi.getHealth(), adminApi.getSupportTickets()]).then(([result, serviceHealth, tickets]) => { if (active) { setData({ ...result, tickets }); setHealth(serviceHealth); } }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof AdminApiError && (reason.status === 401 || reason.status === 403)) {
        adminApi.logout();
        setAuthenticated(false);
        setError("Votre session administrateur a expiré. Connectez-vous à nouveau.");
        return;
      }
      setError(reason instanceof Error ? reason.message : "Impossible de charger les données administrateur.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    const timer = window.setInterval(() => {
      void Promise.all([adminApi.getDashboard(), adminApi.getSupportTickets(), adminApi.getHealth()])
        .then(([dashboard, tickets, serviceHealth]) => { setData({ ...dashboard, tickets }); setHealth(serviceHealth); })
        .catch((reason: unknown) => {
          if (reason instanceof AdminApiError && (reason.status === 401 || reason.status === 403)) {
            adminApi.logout();
            setAuthenticated(false);
            setError("Votre session administrateur a expiré. Connectez-vous à nouveau.");
          }
        });
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [authenticated]);

  const signIn = async (formData: FormData) => {
    setError("");
    setLoginRetryUntil(null);
    setLoading(true);
    try {
      const email = formData.get("email");
      const password = formData.get("password");
      if (typeof email !== "string" || typeof password !== "string") throw new Error("Adresse e-mail ou mot de passe manquant.");
      if (formData.get("intent") === "register") {
        const fullName = formData.get("fullName");
        const registrationKey = formData.get("registrationKey");
        if (typeof fullName !== "string" || typeof registrationKey !== "string") throw new Error("Nom et clé de création requis.");
        await adminApi.register(fullName, email, password, registrationKey);
      } else {
        await adminApi.login(email, password);
      }
      setAuthenticated(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Connexion impossible.");
      if (reason instanceof AdminApiError && reason.status === 429 && reason.retryAfterSeconds !== null) {
        setLoginRetryUntil(Date.now() + reason.retryAfterSeconds * 1000);
      }
    } finally { setLoading(false); }
  };

  const signOut = async () => {
    const serverRevoked = await adminApi.signOut();
    if (!serverRevoked) setNotice("Session effacée sur cet appareil. La révocation serveur sera à vérifier à la prochaine connexion.");
    setAuthenticated(false); setData(emptyData); setScreen("overview");
  };
  const replyToTicket = async (id: string, message: string) => {
    await adminApi.replyToTicket(id, message);
    const tickets = await adminApi.getSupportTickets();
    setData((current) => ({ ...current, tickets }));
  };
  const updateTicketStatus = async (id: string, status: TicketStatus) => {
    await adminApi.updateTicketStatus(id, status);
    const tickets = await adminApi.getSupportTickets();
    setData((current) => ({ ...current, tickets }));
  };
  const refreshDashboard = async () => {
    setRefreshingDashboard(true);
    setError("");
    try {
      const [dashboard, tickets, serviceHealth] = await Promise.all([adminApi.getDashboard(), adminApi.getSupportTickets(), adminApi.getHealth()]);
      setData({ ...dashboard, tickets });
      setHealth(serviceHealth);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible d’actualiser le tableau de bord.");
    } finally { setRefreshingDashboard(false); }
  };
  const refreshHealth = async () => {
    setRefreshingHealth(true);
    try { setHealth(await adminApi.getHealth()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de vérifier les services."); }
    finally { setRefreshingHealth(false); }
  };
  const searchAudit = useCallback(async (search: string, page: number) => {
    const result = await adminApi.searchAudit(search, page);
    setData((current) => ({ ...current, audit: result.items }));
    return result;
  }, []);
  if (!sessionReady) return <div className="panel m-8 py-16 text-center text-sm text-muted">Vérification de la session…</div>;
  if (!authenticated) return <LoginScreen onSubmit={signIn} loading={loading} error={error} retryUntil={loginRetryUntil} />;

  return <AdminShell screen={screen} setScreen={setScreen} openTickets={data.tickets.filter((ticket) => ticket.status !== "Résolu").length} adminName={adminApi.getAdminName()} onLogout={signOut}>
    {error && <div className="mb-5 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-sm text-coral">{error}</div>}
    {notice && <div role="status" className="mb-5 rounded-xl border border-amber/20 bg-amber/5 px-4 py-3 text-sm text-amber">{notice}</div>}
    {loading ? <div className="panel py-16 text-center text-sm text-muted">Chargement des données…</div> : <Suspense fallback={<div className="panel py-16 text-center text-sm text-muted">Chargement de l’écran…</div>}>
      {screen === "overview" && <DashboardPage users={data.users} tickets={data.tickets} alerts={data.alerts} activity={data.activity} metrics={data.metrics} health={health} refreshing={refreshingDashboard} refresh={refreshDashboard} adminName={adminApi.getAdminName()} setScreen={setScreen} selectTicket={(id) => { setFocusedTicketId(id); setScreen("support"); }} />}
      {screen === "users" && <UsersPage />}
      {screen === "revenue" && <FutureAdminPage section="revenue" />}
      {screen === "collaborators" && <FutureAdminPage section="collaborators" />}
      {screen === "support" && <SupportPage tickets={data.tickets} users={data.users} onRefresh={async () => { const tickets = await adminApi.getSupportTickets(); setData((current) => ({ ...current, tickets })); }} onReply={replyToTicket} onStatusChange={updateTicketStatus} initialTicketId={focusedTicketId} onCloseTicket={() => setFocusedTicketId(null)} />}
      {screen === "alerts" && <AlertsPage alerts={data.alerts} />}
      {screen === "health" && <HealthPage health={health} onRefresh={() => { void refreshHealth(); }} refreshing={refreshingHealth} />}
      {screen === "audit" && <AuditPage events={data.audit} onSearch={searchAudit} />}
      {screen === "settings" && <SettingsPage />}
    </Suspense>}
  </AdminShell>;
}
