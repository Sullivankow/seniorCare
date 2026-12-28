import { useEffect, useState } from "react";
import { Bell, Check, CreditCard, KeyRound, LoaderCircle, LockKeyhole, LogOut, Save, ShieldAlert, Smartphone, Wrench } from "lucide-react";
import { PageTitle, StatusBadge } from "../components/ui";
import { adminApi, type AdminSession, type AdminSettings } from "../services/admin-api";
import { formatDateTime } from "../utils/format";

const defaults: AdminSettings = { notificationsEnabled: true, securityAlertsEnabled: true, maintenanceMode: false, appVersion: "1.0.0", maintenanceMessage: "", paidModeEnabled: false };

function Toggle({ checked, onChange, label, description }: Readonly<{ checked: boolean; onChange: (value: boolean) => void; label: string; description: string }>) {
  return <label className="flex cursor-pointer items-start justify-between gap-5 py-4">
    <span><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block max-w-xl text-xs leading-5 text-muted">{description}</span></span>
    <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} aria-label={label} className="mt-0.5 size-5 shrink-0 accent-teal" />
  </label>;
}

function AdminSessions({ onSignedOut }: Readonly<{ onSignedOut: (message: string) => void }>) {
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const load = () => {
    setLoading(true); setError("");
    void adminApi.listSessions().then(setSessions)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger les sessions."))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  const revoke = async (session: AdminSession) => {
    if (session.current) {
      await adminApi.signOut();
      onSignedOut("Votre session a été révoquée. Connectez-vous à nouveau.");
      return;
    }
    if (!window.confirm("Révoquer cette session administrateur ? L’appareil concerné sera déconnecté.")) return;
    setRevokingId(session.id); setError("");
    try { await adminApi.revokeSession(session.id); load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "La révocation a échoué."); }
    finally { setRevokingId(null); }
  };
  const signOutAll = async () => {
    if (!window.confirm("Déconnecter toutes les sessions administrateur, y compris celle-ci ?")) return;
    await adminApi.signOutAll();
    onSignedOut("Toutes les sessions administrateur ont été révoquées. Connectez-vous à nouveau.");
  };
  return <section className="panel xl:col-span-2">
    <div className="flex items-center gap-3">
      <span className="service-icon service-warn"><KeyRound size={18} /></span>
      <div className="flex-1"><h2 className="font-semibold">Sessions actives</h2><p className="mt-1 text-xs text-muted">Jetons de console suivis côté API : révoquez un appareil suspect sans déconnecter les autres.</p></div>
      <button className="button-secondary" onClick={() => void signOutAll()} disabled={loading}><LogOut size={16} />Tout déconnecter</button>
    </div>
    {error && <div role="alert" className="mt-4 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-sm text-coral">{error}</div>}
    {loading ? <p className="mt-4 text-center text-sm text-muted"><LoaderCircle className="mx-auto mb-2 animate-spin" size={20} />Chargement des sessions…</p>
      : sessions.length === 0 ? <p className="mt-4 text-sm text-muted">Aucune session active.</p>
        : <ul className="mt-4 divide-y divide-line">
          {sessions.map((session) => <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold" title={session.userAgent ?? undefined}>{session.userAgent || "Appareil inconnu"}</span>
              <span className="mt-0.5 block text-xs text-muted">Depuis le {formatDateTime(session.createdAt)} · expire le {formatDateTime(session.expiresAt)}{session.ip ? ` · ${session.ip}` : ""}</span>
            </span>
            {session.current && <StatusBadge tone="good">Cette session</StatusBadge>}
            <button className="button-secondary" onClick={() => void revoke(session)} disabled={revokingId === session.id}>
              {revokingId === session.id ? "Révocation…" : session.current ? "Se déconnecter" : "Révoquer"}
            </button>
          </li>)}
        </ul>}
  </section>;
}

export function SettingsPage({ onSignedOut }: Readonly<{ onSignedOut: (message: string) => void }>) {
  const [settings, setSettings] = useState<AdminSettings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    void adminApi.getSettings().then((result) => { if (active) setSettings({ ...defaults, ...result }); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger les réglages."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const update = <K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) => { setSettings((current) => ({ ...current, [key]: value })); setSaved(false); };
  const save = async () => {
    const version = settings.appVersion.trim();
    if (version && !/^\d+\.\d+(\.\d+)?(-[0-9A-Za-z.-]+)?$/.test(version)) {
      setError("Version de référence invalide : utilisez un format « 1.0 » ou « 1.0.0 ».");
      return;
    }
    setSaving(true); setError(""); setSaved(false);
    try { setSettings(await adminApi.saveSettings(settings)); setSaved(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "L’enregistrement a échoué."); }
    finally { setSaving(false); }
  };
  return <>
    <PageTitle eyebrow="Administration" title="Réglages" description="Gérez les notifications, les options de sécurité et les informations de maintenance de la console." action={<button className="button-primary" onClick={() => void save()} disabled={loading || saving}><Save size={16} />{saving ? "Enregistrement…" : "Enregistrer"}</button>} />
    {error && <div role="alert" className="mb-4 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-sm text-coral">{error}</div>}
    {saved && <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-sm text-green"><Check size={16} /> Réglages enregistrés dans le backend.</div>}
    {loading ? <section className="panel py-16 text-center text-sm text-muted"><LoaderCircle className="mx-auto mb-2 animate-spin" size={20} />Chargement des réglages…</section> : <div className="grid gap-4 xl:grid-cols-2">
      <section className="panel"><div className="flex items-center gap-3"><span className="service-icon service-good"><Bell size={18} /></span><div><h2 className="font-semibold">Notifications</h2><p className="mt-1 text-xs text-muted">Préférences de communication de la plateforme</p></div></div><div className="mt-3 divide-y divide-line"><Toggle checked={settings.notificationsEnabled} onChange={(value) => update("notificationsEnabled", value)} label="Notifications de la plateforme" description="Autoriser l’envoi des notifications push générées par Izivey." /><Toggle checked={settings.securityAlertsEnabled} onChange={(value) => update("securityAlertsEnabled", value)} label="Alertes de sécurité" description="Conserver l’émission des alertes liées aux événements de sécurité." /></div></section>
      <section className="panel"><div className="flex items-center gap-3"><span className="service-icon service-warn"><LockKeyhole size={18} /></span><div><h2 className="font-semibold">Sécurité</h2><p className="mt-1 text-xs text-muted">État de protection de l’espace administrateur</p></div></div><div className="mt-4 rounded-xl bg-canvas p-4"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm font-semibold"><ShieldAlert size={16} />Accès administrateur</div><StatusBadge tone="good">Protégé</StatusBadge></div><p className="mt-2 text-xs leading-5 text-muted">Authentification par jeton, contrôle de rôle administrateur et journalisation des actions sensibles sont actifs côté API.</p></div><p className="mt-3 text-xs text-muted">La durée de session et la politique de mot de passe sont définies par la configuration serveur.</p></section>
      <section className="panel"><div className="flex items-center gap-3"><span className="service-icon service-good"><CreditCard size={18} /></span><div className="flex-1"><h2 className="font-semibold">Monétisation</h2><p className="mt-1 text-xs text-muted">Interrupteur unique des formules payantes</p></div><StatusBadge tone={settings.paidModeEnabled ? "warning" : "good"}>{settings.paidModeEnabled ? "Formules appliquées" : "Gratuit pour tous"}</StatusBadge></div><div className="mt-3 border-b border-line"><Toggle checked={settings.paidModeEnabled} onChange={(value) => update("paidModeEnabled", value)} label="Mode payant" description="Éteint : lancement gratuit, tous les comptes accèdent à tout. Allumé : les formules Essentiel, Famille et Famille Plus s’appliquent immédiatement, sans redéploiement." /></div></section>
      <AdminSessions onSignedOut={onSignedOut} />
      <section className="panel xl:col-span-2"><div className="flex items-center gap-3"><span className="service-icon service-good"><Smartphone size={18} /></span><div><h2 className="font-semibold">Version de l’application</h2><p className="mt-1 text-xs text-muted">Informations affichées par la console pour le suivi des déploiements</p></div></div><label className="mt-5 block max-w-xs text-sm font-medium" htmlFor="app-version">Version de référence</label><input id="app-version" className="text-input mt-2 w-full max-w-xs" maxLength={100} value={settings.appVersion} onChange={(event) => update("appVersion", event.target.value)} placeholder="1.0.0" /><p className="mt-2 text-xs text-muted">La version réellement installée sur les appareils reste consultable dans Santé du service.</p></section>
      <section className="panel xl:col-span-2"><div className="flex items-center gap-3"><span className="service-icon service-warn"><Wrench size={18} /></span><div className="flex-1"><h2 className="font-semibold">Maintenance</h2><p className="mt-1 text-xs text-muted">Préparez un message de maintenance et activez le mode maintenance de la console.</p></div><StatusBadge tone={settings.maintenanceMode ? "warning" : "good"}>{settings.maintenanceMode ? "Activé" : "Inactif"}</StatusBadge></div><div className="mt-3 border-b border-line"><Toggle checked={settings.maintenanceMode} onChange={(value) => update("maintenanceMode", value)} label="Mode maintenance" description="Marquer la plateforme comme en maintenance dans les réglages administrateur." /></div><label className="mt-4 block text-sm font-medium" htmlFor="maintenance-message">Message de maintenance</label><textarea id="maintenance-message" className="text-area mt-2 min-h-24 w-full resize-y" maxLength={500} value={settings.maintenanceMessage} onChange={(event) => update("maintenanceMessage", event.target.value)} placeholder="Message destiné à informer l’équipe…" /><p className="mt-1 text-right text-xs text-muted">{settings.maintenanceMessage.length}/500</p></section>
    </div>}
  </>;
}
