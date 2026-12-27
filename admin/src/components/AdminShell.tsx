import { useEffect, useState } from "react";
import { Activity, Bell, ChevronDown, ClipboardList, HeartPulse, LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, X } from "lucide-react";
import type { ReactNode } from "react";
import type { Screen } from "../types";
import { Initials } from "./ui";

const navigation: { id: Screen; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "users", label: "Utilisateurs", icon: Users },
  { id: "support", label: "Support & bugs", icon: ClipboardList },
  { id: "alerts", label: "Alertes", icon: Bell },
  { id: "health", label: "Santé du service", icon: HeartPulse },
  { id: "audit", label: "Journal d'audit", icon: Activity },
  { id: "settings", label: "Réglages", icon: Settings },
];

export function AdminShell({ screen, setScreen, openTickets, adminName, onLogout, children }: Readonly<{ screen: Screen; setScreen: (screen: Screen) => void; openTickets: number; adminName: string; onLogout: () => void; children: ReactNode }>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const active = navigation.find((item) => item.id === screen);
  const changeScreen = (next: Screen) => { setScreen(next); setMenuOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setScreen("users");
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setScreen]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {menuOpen && <button className="fixed inset-0 z-30 bg-ink/40 lg:hidden" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
      <aside className={`admin-sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="brand-mark"><HeartPulse size={22} strokeWidth={2.2} /></div>
          <div><p className="text-[16px] font-bold leading-tight text-white">Izivey</p><p className="mt-0.5 text-[11px] text-white/55">ESPACE ADMINISTRATEUR</p></div>
          <button className="ml-auto text-white/70 lg:hidden" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>
        <div className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.13em] text-white/40">Pilotage</div>
        <nav className="mt-3 space-y-1" aria-label="Navigation principale">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => changeScreen(id)} className={`nav-link ${screen === id ? "nav-active" : ""}`} aria-current={screen === id ? "page" : undefined}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {id === "support" && openTickets > 0 && <span className="ml-auto rounded-full bg-coral px-2 py-0.5 text-[11px] font-bold text-white">{openTickets}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.07] p-3">
            <div className="grid size-9 place-items-center rounded-full bg-white/15 text-white"><ShieldCheck size={18} /></div>
            <div><p className="text-xs font-semibold text-white">Session protégée</p><p className="mt-0.5 text-[11px] text-white/50">Effacée à la fermeture de l’onglet</p></div>
          </div>
          <button className="mt-3 flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-white/[0.07]" onClick={onLogout}>
            <Initials name={adminName} className="admin-avatar" />
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{adminName}</span><span className="mt-0.5 block text-[11px] text-white/50">Administrateur</span></span>
            <LogOut size={15} className="text-white/50" />
          </button>
        </div>
      </aside>

      <div className="lg:pl-[250px]">
        <header className="topbar">
          <button className="icon-button lg:hidden" aria-label="Ouvrir le menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
          <div className="hidden min-w-0 items-center gap-2 text-sm text-muted md:flex"><span>Izivey</span><span className="text-line">/</span><span className="font-semibold text-ink">{active?.label}</span></div>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <button className="top-search hidden sm:flex" onClick={() => changeScreen("users")}><Search size={15} /><span>Rechercher un utilisateur</span><kbd>⌘ K</kbd></button>
            <button className="icon-button relative" aria-label="Voir les alertes" onClick={() => changeScreen("alerts")}><Bell size={18} />{openTickets > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-coral ring-2 ring-white" />}</button>
            <button className="hidden items-center gap-2 border-l border-line pl-4 sm:flex" onClick={() => changeScreen("settings")}><Initials name={adminName} className="admin-avatar light-avatar" /><span className="max-w-28 truncate text-xs font-semibold">{adminName.split(" ")[0]}</span><ChevronDown size={14} className="text-muted" /></button>
          </div>
        </header>
        <main className="mx-auto max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">{children}</main>
        <footer className="px-4 pb-6 text-center text-[11px] text-muted sm:px-7 lg:px-9">Izivey Admin · Console de gestion</footer>
      </div>
    </div>
  );
}
