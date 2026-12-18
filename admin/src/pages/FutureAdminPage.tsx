import { BriefcaseBusiness, ChartColumnIncreasing, Clock3, CreditCard, ShieldCheck, UsersRound } from "lucide-react";
import { PageTitle, StatusBadge } from "../components/ui";

const sections = {
  revenue: {
    eyebrow: "Pilotage financier",
    title: "Revenus & abonnements",
    description: "Un espace dédié au suivi des abonnements des familles et des revenus SeniorCare.",
    icon: ChartColumnIncreasing,
    items: [
      { icon: UsersRound, title: "Familles abonnées", detail: "Identifier les comptes abonnés, leur formule et l’état de leur abonnement." },
      { icon: CreditCard, title: "Paiements", detail: "Consulter les transactions, renouvellements, remboursements et incidents de paiement." },
      { icon: ChartColumnIncreasing, title: "Revenus", detail: "Suivre les revenus récurrents, leur évolution et les périodes sélectionnées." },
    ],
    note: "Aucun abonnement ni revenu n’est encore suivi depuis la console.",
  },
  collaborators: {
    eyebrow: "Équipe d’administration",
    title: "Collaborateurs",
    description: "Préparez la gestion des personnes autorisées à participer à l’administration de SeniorCare.",
    icon: BriefcaseBusiness,
    items: [
      { icon: UsersRound, title: "Comptes collaborateurs", detail: "Inviter des collègues et gérer leur accès à la console." },
      { icon: ShieldCheck, title: "Rôles et permissions", detail: "Définir les actions accessibles à chaque membre de l’équipe." },
      { icon: Clock3, title: "Suivi des accès", detail: "Consulter les dernières connexions et les actions effectuées dans la console." },
    ],
    note: "La création de comptes collaborateurs et la gestion des permissions seront ajoutées dans une prochaine étape.",
  },
} as const;

export function FutureAdminPage({ section }: Readonly<{ section: keyof typeof sections }>) {
  const content = sections[section];
  return <>
    <PageTitle eyebrow={content.eyebrow} title={content.title} description={content.description} action={<StatusBadge tone="warning">En préparation</StatusBadge>} />
    <section className="panel">
      <div className="flex items-start gap-4 rounded-xl bg-canvas p-5 sm:p-6">
        <span className="service-icon service-warn"><content.icon size={20} /></span>
        <div><h2 className="font-semibold">Cette section arrive bientôt</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">La navigation est en place pour préparer la suite. Les fonctionnalités de gestion seront développées dans une prochaine étape.</p></div>
      </div>
      <h3 className="mt-7 text-sm font-semibold">Fonctionnalités prévues</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {content.items.map(({ icon: Icon, title, detail }) => <article key={title} className="rounded-xl border border-line p-4">
          <Icon size={18} className="text-teal" /><h4 className="mt-3 text-sm font-semibold">{title}</h4><p className="mt-1 text-xs leading-5 text-muted">{detail}</p>
        </article>)}
      </div>
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">{content.note}</p>
    </section>
  </>;
}
