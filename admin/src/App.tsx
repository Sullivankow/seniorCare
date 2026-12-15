import { lazy, Suspense, useEffect, useState } from "react";
import { LoginScreen } from "./components/LoginScreen";
import { AdminShell } from "./components/AdminShell";
import { AdminApiError, adminApi } from "./services/admin-api";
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
  const [loginRetryUntil, setLoginRetryUntil] = useState<number | null>(null);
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

  if (!authenticated) return <LoginScreen onSubmit={signIn} loading={loading} error={error} retryUntil={loginRetryUntil} />;

  return <AdminShell screen={screen} setScreen={setScreen} openTickets={data.tickets.filter((ticket) => ticket.status !== "Résolu").length} adminName={adminApi.getAdminName()} onLogout={signOut}>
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
