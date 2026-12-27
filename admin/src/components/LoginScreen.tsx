import { useEffect, useState } from "react";
import { ArrowRight, HeartPulse, ShieldCheck } from "lucide-react";

interface LoginScreenProps {
  onSubmit: (data: FormData) => void | Promise<void>;
  loading: boolean;
  error: string;
  retryUntil: number | null;
}

export function LoginScreen({ onSubmit, loading, error, retryUntil }: Readonly<LoginScreenProps>) {
  const [creating, setCreating] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  // Account bootstrap stays visible in development only: in production, the first
  // admin is created with a direct API call so the form is never advertised.
  const allowBootstrap = !import.meta.env.PROD;

  useEffect(() => {
    if (retryUntil === null) {
      setSecondsLeft(0);
      return;
    }
    const updateCountdown = () => setSecondsLeft(Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000)));
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [retryUntil]);

  const countdownLabel = `${Math.floor(secondsLeft / 60)} min ${String(secondsLeft % 60).padStart(2, "0")} s`;
  return (
    <main className="login-screen">
      <section className="login-panel">
        <div className="flex items-center gap-3">
          <div className="brand-mark login-mark"><HeartPulse size={23} /></div>
          <div><p className="text-lg font-bold">Izivey</p><p className="text-xs text-muted">Administration</p></div>
        </div>

        <div className="mt-10">
          <p className="eyebrow">Espace sécurisé</p>
          <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.035em]">{creating ? "Créer le compte admin" : "Connexion administrateur"}</h1>
          <p className="mt-3 text-sm leading-6 text-muted">{creating ? "La création nécessite la clé de bootstrap fournie par le responsable technique." : "Connectez-vous au poste de contrôle de Izivey."}</p>
        </div>

        <form action={onSubmit} className="mt-7 space-y-4">
          <input type="hidden" name="intent" value={creating ? "register" : "login"} />
          {creating && <label className="form-label">Nom complet<input name="fullName" autoComplete="name" minLength={2} required /></label>}
          <label className="form-label">Adresse e-mail administrateur<input name="email" type="email" autoComplete="username" required placeholder="admin@izivey.fr" /></label>
          <label className="form-label">Mot de passe<input name="password" type="password" autoComplete={creating ? "new-password" : "current-password"} minLength={creating ? 12 : undefined} required /></label>
          {creating && <label className="form-label">Clé de création<input name="registrationKey" type="password" autoComplete="off" required /></label>}
          <button className="button-primary w-full" type="submit" disabled={loading || secondsLeft > 0}>
            {loading ? "Veuillez patienter…" : secondsLeft > 0 ? `Réessayez dans ${countdownLabel}` : creating ? "Créer le compte" : "Se connecter"}<ArrowRight size={16} />
          </button>
        </form>
        {allowBootstrap && <button type="button" className="mt-4 w-full text-center text-xs font-semibold text-green hover:underline" onClick={() => setCreating((value) => !value)}>
          {creating ? "J’ai déjà un compte : me connecter" : "Créer un compte administrateur"}
        </button>}

        {error && <p role="alert" className="mt-4 rounded-lg bg-coral/10 p-3 text-sm text-coral">{error}</p>}
        <div className="mt-6 flex gap-3 rounded-xl bg-green/8 p-4">
          <ShieldCheck size={19} className="mt-0.5 shrink-0 text-green" />
          <p className="text-xs leading-5 text-muted">
            Connexion sécurisée par l’API. La clé de création est vérifiée côté serveur et n’est jamais enregistrée dans le navigateur.
          </p>
        </div>
        <p className="mt-6 text-center text-[11px] text-muted">Console d’administration · Izivey</p>
      </section>

      <aside className="login-aside">
        <div className="login-aside-content">
          <span className="eyebrow text-white/60">Accompagnement au quotidien</span>
          <h2>La tranquillité d’esprit, en un regard.</h2>
          <p>Une vue claire sur l’activité, le support et le bon fonctionnement du service.</p>
          <div className="login-aside-stat">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10"><HeartPulse size={19} /></span>
            <span><strong>Izivey</strong><small>Console de pilotage</small></span>
          </div>
        </div>
      </aside>
    </main>
  );
}
