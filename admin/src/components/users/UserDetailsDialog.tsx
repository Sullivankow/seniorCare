import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";
import { AdminApiError, adminApi } from "../../services/admin-api";
import type { AdminUser, UserRole } from "../../types";
import { Initials } from "../ui";
import { formatBytes, formatDateTime } from "../../utils/format";

export function UserDetailsDialog({ user, onClose, onUpdated, onDeleted }: Readonly<{
  user: AdminUser; onClose: () => void; onUpdated: (user: AdminUser) => void; onDeleted: () => void;
}>) {
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [nextRole, setNextRole] = useState<UserRole>(user.role);
  const [nextStatus, setNextStatus] = useState<AdminUser["subscriptionStatus"]>(user.subscriptionStatus);
  const [nextPlan, setNextPlan] = useState<AdminUser["subscriptionPlan"]>(user.subscriptionPlan);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // showModal() enables focus trap and Esc handling; `open` alone does neither.
    dialogRef.current?.showModal();
  }, []);

  // Keep the detail view focused on account administration; health records remain outside the admin console.
  const reload = async () => onUpdated(await adminApi.getUser(user.id));
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    try {
      await adminApi.updateUser(user.id, { fullName, email, phone: phone.trim() || null });
      setEditing(false);
      await reload();
      setSuccess("Profil du compte enregistré.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer le profil."); }
    finally { setBusy(false); }
  };
  const saveRole = async () => {
    if (nextRole === user.role) return;
    const warning = nextRole === "Famille"
      ? "Le changement ne sera accepté que si le compte senior ne possède aucun suivi, lien ou dossier associé. Continuer ?"
      : "Les rattachements familiaux existants doivent être retirés avant le changement. Un nouveau code d’invitation sera généré. Continuer ?";
    if (!window.confirm(warning)) return;
    setBusy(true); setError(""); setSuccess("");
    try { await adminApi.setUserRole(user.id, nextRole); await reload(); setSuccess("Rôle du compte mis à jour."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier le rôle."); }
    finally { setBusy(false); }
  };
  const toggleActive = async () => {
    const action = user.isActive ? "Désactiver" : "Réactiver";
    const detail = user.isActive
      ? "Le compte ne pourra plus se connecter ni utiliser l’application."
      : "Le compte pourra de nouveau se connecter et utiliser l’application.";
    if (!window.confirm(`${action} le compte de ${user.name} ? ${detail}`)) return;
    setBusy(true); setError(""); setSuccess("");
    try { await adminApi.setUserActive(user.id, !user.isActive); await reload(); setSuccess(user.isActive ? "Compte désactivé." : "Compte réactivé."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier le statut du compte."); }
    finally { setBusy(false); }
  };
  const saveSubscription = async () => {
    if (nextStatus === user.subscriptionStatus && nextPlan === user.subscriptionPlan) return;
    setBusy(true); setError(""); setSuccess("");
    try {
      const updated = await adminApi.setSubscription(user.id, nextStatus, nextPlan);
      // La réponse partielle ne porte pas l'usage disque : recharger la fiche complète.
      await reload();
      setSuccess(`Abonnement mis à jour : ${subscriptionLabel(updated.subscriptionStatus)} · ${planLabel(updated.effectivePlan)}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier l'abonnement."); }
    finally { setBusy(false); }
  };
  const toggleBetaAccess = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const updated = await adminApi.setBetaAccess(user.id, !user.isBetaTester);
      await reload();
      setSuccess(updated.isBetaTester
        ? "Accès bêta activé : les fonctions premium sont accessibles."
        : updated.subscriptionStatus === "ACTIVE" ? "Accès bêta retiré; l'abonnement actif conserve les fonctions premium." : "Accès bêta retiré.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier l'accès bêta."); }
    finally { setBusy(false); }
  };
  const deleteAccount = async () => {
    const impact = user.role === "Senior"
      ? "Le dossier senior, ses pointages, alertes, liens familiaux, contacts et médias seront supprimés."
      : "Les rattachements du proche, ses tickets et les médias qu’il a envoyés seront supprimés.";
    if (!window.confirm(`Supprimer définitivement le compte de ${user.name} ? ${impact} Cette action est irréversible.`)) return;
    setBusy(true); setError("");
    try { await adminApi.deleteUser(user.id); onDeleted(); }
    catch (reason) { setError(reason instanceof AdminApiError ? reason.message : reason instanceof Error ? reason.message : "Impossible de supprimer ce compte."); }
    finally { setBusy(false); }
  };

  // preventDefault keeps closing under React control (Esc would otherwise close natively and desync state).
  return <dialog ref={dialogRef} className="modal-backdrop" aria-label={`Fiche de ${user.name}`} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}>
    <section className="detail-modal max-h-[90vh] overflow-y-auto">
      <div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><Initials name={user.name} className="person-avatar large-avatar" /><div><h2 className="text-lg font-semibold">{user.name}</h2><p className="mt-1 text-sm text-muted">{user.role} · {user.email}</p></div></div><button className="icon-button" aria-label="Fermer" onClick={onClose}><X size={17} /></button></div>
      {error && <p role="alert" className="rounded-lg border border-coral/20 bg-coral/5 p-3 text-sm text-coral">{error}</p>}
      {success && <p role="status" className="rounded-lg border border-green/20 bg-green/5 p-3 text-sm text-green">{success}</p>}
      {editing ? <form className="mt-5 space-y-4" onSubmit={(event) => void saveProfile(event)}>
        <label className="block text-sm font-medium">Nom complet<input className="text-input mt-1" value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={100} required /></label>
        <label className="block text-sm font-medium">E-mail<input className="text-input mt-1" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
        <label className="block text-sm font-medium">Téléphone<input className="text-input mt-1" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} /></label>
        <div className="flex justify-end gap-2"><button className="button-secondary" type="button" onClick={() => { setFullName(user.name); setEmail(user.email); setPhone(user.phone ?? ""); setEditing(false); }}>Annuler</button><button className="button-primary" type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le profil"}</button></div>
      </form> : <>
        <div className="detail-facts mt-5">
          <Fact label="E-mail" value={user.email} /><Fact label="Téléphone" value={user.phone || "Non renseigné"} />
          <Fact label="Statut du compte" value={user.isActive ? "Actif" : "Désactivé"} /><Fact label="Créé le" value={formatDateTime(user.createdAt)} />
          <Fact label="Accès bêta" value={user.isBetaTester ? "Activé · accès premium accordé" : "Désactivé"} />
          {user.betaAccessExpiresAt && <Fact label={user.isBetaTester ? "Fin de la bêta" : "Bêta expirée le"} value={formatDateTime(user.betaAccessExpiresAt)} />}
          <Fact label="Abonnement" value={`${subscriptionLabel(user.subscriptionStatus)} · ${planLabel(user.subscriptionPlan)}`} />
          <Fact label="Formule effective" value={planLabel(user.effectivePlan)} />
          <Fact label="Dernier pointage" value={user.checkin === "—" ? "Aucun pointage" : formatDateTime(user.checkin)} />
          <Fact label="Photo de profil" value={user.profilePhotoUpdatedAt ? `Ajoutée le ${formatDateTime(user.profilePhotoUpdatedAt)}` : "Aucune photo"} />
          <Fact label="Conditions acceptées" value={user.termsAcceptedAt ? `${formatDateTime(user.termsAcceptedAt)} · version ${user.termsVersion ?? "inconnue"}` : "Non renseigné"} />
          <Fact label="Confidentialité acceptée" value={user.privacyPolicyAcceptedAt ? `${formatDateTime(user.privacyPolicyAcceptedAt)} · version ${user.privacyPolicyVersion ?? "inconnue"}` : "Non renseigné"} />
          {user.role === "Senior" && <Fact label="Code d’invitation expire le" value={user.inviteCodeExpiresAt ? formatDateTime(user.inviteCodeExpiresAt) : "Aucun code actif"} />}
          {user.role === "Senior" && <Fact label="Stockage de l’espace" value={storageLabel(user)} />}
          <div className="col-span-2"><small>Comptes liés</small><strong>{user.linkedUsers.join(", ") || "Aucun compte lié"}</strong></div>
        </div>
        <div className="mt-6 border-t border-line pt-5"><label className="block text-sm font-semibold">Rôle du compte<select className="filter-select ml-3" value={nextRole} onChange={(event) => setNextRole(event.target.value as UserRole)} disabled={busy}><option>Senior</option><option>Famille</option></select></label><p className="mt-2 text-xs text-muted">Les changements qui rendraient les données existantes inaccessibles sont refusés par le serveur.</p><button className="button-secondary mt-3" onClick={() => void saveRole()} disabled={busy || nextRole === user.role}>Appliquer le rôle</button></div>
        <div className="mt-5 border-t border-line pt-5"><div className="flex items-center justify-between gap-4"><div><h3 className="text-sm font-semibold">Accès bêta</h3><p className="mt-1 text-xs text-muted">Accorde à ce compte les fonctions premium sans abonnement. Les comptes liés ne sont pas modifiés.</p></div><button className={user.isBetaTester ? "button-secondary" : "button-primary"} onClick={() => void toggleBetaAccess()} disabled={busy}>{user.isBetaTester ? "Désactiver la bêta" : "Activer la bêta"}</button></div></div>
        {user.role === "Famille" && <div className="mt-5 border-t border-line pt-5"><h3 className="text-sm font-semibold">Abonnement</h3><p className="mt-1 text-xs text-muted">Attribution manuelle en attendant les achats Apple/Google. Seul un statut actif ouvre la formule choisie.</p><div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-sm font-medium">Statut <select className="filter-select ml-1" value={nextStatus} onChange={(event) => setNextStatus(event.target.value as AdminUser["subscriptionStatus"])} disabled={busy}><option value="NONE">Aucun</option><option value="ACTIVE">Actif</option><option value="EXPIRED">Expiré</option><option value="CANCELED">Résilié</option></select></label><label className="text-sm font-medium">Formule <select className="filter-select ml-1" value={nextPlan} onChange={(event) => setNextPlan(event.target.value as AdminUser["subscriptionPlan"])} disabled={busy}><option value="FAMILLE">Famille</option><option value="FAMILLE_PLUS">Famille Plus</option></select></label><button className="button-primary" onClick={() => void saveSubscription()} disabled={busy || (nextStatus === user.subscriptionStatus && nextPlan === user.subscriptionPlan)}>Appliquer</button></div></div>}
        <div className="mt-5 flex flex-wrap justify-between gap-2"><button className="button-secondary" onClick={() => setEditing(true)} disabled={busy}>Modifier le profil</button><div className="flex flex-wrap gap-2"><button className={user.isActive ? "button-secondary" : "button-primary"} onClick={() => void toggleActive()} disabled={busy}>{user.isActive ? "Désactiver" : "Réactiver"}</button><button className="button-danger" onClick={() => void deleteAccount()} disabled={busy}>Supprimer</button></div></div>
      </>}
    </section>
  </dialog>;
}

function Fact({ label, value }: Readonly<{ label: string; value: string }>) { return <div><small>{label}</small><strong>{value}</strong></div>; }
function storageLabel(user: AdminUser) {
  if (user.storageUsedBytes === null || user.storageUsedBytes === undefined) return "—";
  if (!user.storageQuotaBytes) return formatBytes(user.storageUsedBytes);
  return `${formatBytes(user.storageUsedBytes)} sur ${formatBytes(user.storageQuotaBytes)}`;
}
function subscriptionLabel(status: AdminUser["subscriptionStatus"]) {
  return ({ NONE: "Aucun", ACTIVE: "Actif", EXPIRED: "Expiré", CANCELED: "Résilié" } as const)[status] ?? "Aucun";
}
function planLabel(plan: AdminUser["effectivePlan"] | AdminUser["subscriptionPlan"]) {
  return ({ ESSENTIEL: "Essentiel", FAMILLE: "Famille", FAMILLE_PLUS: "Famille Plus" } as const)[plan] ?? plan;
}
