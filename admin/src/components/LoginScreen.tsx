import { ArrowRight, HeartPulse, ShieldCheck } from "lucide-react";
import { adminApi } from "../services/admin-api";

interface LoginScreenProps {
  onSubmit: (data: FormData) => void;
  loading: boolean;
  error: string;
}

export function LoginScreen({ onSubmit, loading, error }: Readonly<LoginScreenProps>) {
  return (
    <main className="login-screen">
      <section className="login-panel">
        <div className="flex items-center gap-3">
          <div className="brand-mark login-mark"><HeartPulse size={23} /></div>
          <div><p className="text-lg font-bold">SeniorCare</p><p className="text-xs text-muted">Administration</p></div>
        </div>

        <div className="mt-10">
          <p className="eyebrow">Espace sécurisé</p>
          <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.035em]">Bonjour Sullivan</h1>
          <p className="mt-3 text-sm leading-6 text-muted">Connectez-vous au poste de contrôle de SeniorCare.</p>
        </div>

        {adminApi.isApiMode ? (
          <form action={onSubmit} className="mt-7 space-y-4">
            <label className="form-label">Adresse e-mail administrateur<input name="email" type="email" autoComplete="username" required placeholder="admin@seniorcare.fr" /></label>
            <label className="form-label">Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>
            <button className="button-primary w-full" type="submit" disabled={loading}>
              {loading ? "Connexion…" : "Se connecter"}<ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <button className="button-primary mt-7 w-full" onClick={() => onSubmit(new FormData())}>
            Entrer dans la démo <ArrowRight size={16} />
          </button>
        )}

        {error && <p role="alert" className="mt-4 rounded-lg bg-coral/10 p-3 text-sm text-coral">{error}</p>}
        <div className="mt-6 flex gap-3 rounded-xl bg-green/8 p-4">
          <ShieldCheck size={19} className="mt-0.5 shrink-0 text-green" />
          <p className="text-xs leading-5 text-muted">
            {adminApi.isApiMode
              ? "Authentification via l’API administrateur. Les accès doivent être réservés aux rôles autorisés."
              : "Maquette interactive · données fictives · aucune action n’est envoyée au serveur."}
          </p>
        </div>
        <p className="mt-6 text-center text-[11px] text-muted">Console d’administration · SeniorCare</p>
      </section>

      <aside className="login-aside">
        <div className="login-aside-content">
          <span className="eyebrow text-white/60">Accompagnement au quotidien</span>
          <h2>La tranquillité d’esprit, en un regard.</h2>
          <p>Une vue claire sur l’activité, le support et le bon fonctionnement du service.</p>
          <div className="login-aside-stat">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10"><HeartPulse size={19} /></span>
            <span><strong>SeniorCare</strong><small>Console de pilotage</small></span>
          </div>
        </div>
      </aside>
    </main>
  );
}
