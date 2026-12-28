import { LEGAL_IDENTITY as ID } from './legalIdentity';
import { SettingsInfoSection } from './SettingsInfoPage';

/**
 * Textes juridiques partagés entre les réglages connectés et l'inscription publique,
 * pour que le consentement horodaté à l'inscription porte sur les mêmes textes.
 * Coordonnées : voir `legalIdentity.ts`, seul fichier à renseigner avant publication
 * (`npm run legal:check` refuse la publication tant qu'il reste des mentions « À ... »).
 */
const CONTACT_LINE = `${ID.companyName}, ${ID.address} — ${ID.email} — ${ID.phone}.`;

export const termsSections: readonly SettingsInfoSection[] = [
    {
        title: 'Objet et définitions',
        body: `Les présentes conditions d’utilisation (ci-après « CGU ») encadrent l’accès et l’usage du service ${ID.appName}, application mobile de veille bienveillante entre un senior et ses proches : pointages quotidiens « tout va bien », alertes d’urgence, agenda partagé, photos, messages vocaux, demandes d’aide et, selon la formule, dossier santé (traitements, ordonnances, fiche santé, spécialistes). « Compte senior » : compte de la personne suivie. « Compte famille » : compte d’un proche lié. « Espace senior » : ensemble des données et contenus rattachés à un senior. L’éditeur du service est ${CONTACT_LINE} L’acceptation des présentes CGU est obligatoire pour créer un compte ; elle est horodatée avec leur version.`,
    },
    {
        title: 'Accès au service et éligibilité',
        body: 'Le service est accessible depuis un téléphone compatible disposant d’une connexion internet. La création d’un compte est réservée aux personnes d’au moins 15 ans ; un mineur ne peut s’inscrire qu’avec l’accord du titulaire de l’autorité parentale. Le compte senior est gratuit. Certaines fonctions (photos et messages vocaux, dossier santé selon la formule) nécessitent pour le proche une formule Famille ou Famille Plus, ou un accès bêta accordé par l’éditeur. Les formules, prix et limites (proches suivis, historique) sont décrits dans l’écran Formules de l’application et dans les conditions de vente.',
    },
    {
        title: 'Rôles et rattachements',
        body: 'Le senior génère depuis son application un code d’invitation à usage personnel, valable 7 jours, qu’il communique lui-même aux proches de son choix. Un proche ne peut suivre un senior qu’avec ce code ; le senior peut retirer un proche à tout moment depuis son application, ce qui coupe immédiatement son accès. Chaque utilisateur n’accède qu’à son propre compte et, pour un proche, aux seuls seniors auxquels il est lié. L’éditeur ne met en relation que des personnes qui se connaissent : il ne propose ni annuaire ni mise en relation avec des tiers.',
    },
    {
        title: 'Compte et sécurité',
        body: 'Vous fournissez des informations exactes (nom, e-mail) et maintenez votre compte à jour depuis le profil. Le mot de passe comporte au moins 12 caractères et reste strictement confidentiel ; toute action réalisée avec vos identifiants est réputée émaner de vous. En cas de perte, de vol ou d’usage suspecté, réinitialisez immédiatement votre mot de passe (lien à usage unique valable 15 minutes) et prévenez le support. Les sessions mobiles expirent automatiquement ; toute modification de l’e-mail ou du mot de passe déconnecte vos autres appareils par sécurité.',
    },
    {
        title: 'Données de santé : consentement explicite',
        body: 'Le dossier santé (profil santé, traitements et prises, ordonnances, spécialistes) et certains pointages (par exemple « Pas très en forme ») ou messages d’alerte peuvent révéler des données de santé. En acceptant les présentes CGU puis en renseignant volontairement ces informations, vous consentez explicitement à leur traitement pour le fonctionnement du service : affichage aux seuls proches liés au senior concerné et rappels. Ce consentement est facultatif : le service reste utilisable sans dossier santé. Vous pouvez le retirer à tout moment en supprimant les données concernées ou votre compte, depuis l’application ; le retrait ne remet pas en cause les traitements effectués auparavant. Voir la politique de confidentialité (finalités, durées, droits).',
    },
    {
        title: 'Contenus et conduite',
        body: 'Vous ne publiez que des contenus licites, respectueux des personnes et dont vous détenez les droits (photos, messages vocaux, légendes, documents). Sont interdits : contenus illicites, violents, haineux, diffamatoires, attentatoires à la vie privée, ou portant atteinte aux droits de tiers. En publiant un contenu, vous accordez aux seuls proches liés concernés une autorisation d’affichage dans l’application, révocable par suppression du contenu ou du compte. Tout contenu manifestement illicite signalé au support est examiné et peut être retiré ; l’éditeur peut suspendre un compte en cas de manquement grave ou répété.',
    },
    {
        title: 'Limites du service',
        body: `${ID.appName} n’est ni un service d’urgence, ni un dispositif médical, ni un service de surveillance 24h/24 : les alertes SOS préviennent uniquement les proches liés, jamais les secours publics, et ne remplacent ni un appel d’urgence ni un avis médical. Le service dépend de votre téléphone, de sa batterie, de sa connexion et des autorisations accordées (notifications, position au premier plan lors d’un SOS). L’espace de stockage de chaque senior est limité (1 Go par défaut, photos, vocaux et ordonnances cumulés) : au-delà, les nouveaux envois sont refusés jusqu’à libération d’espace. Des interruptions pour maintenance ou cas de force majeure peuvent survenir.`,
    },
    {
        title: 'Abonnements',
        body: 'Les formules payantes sont souscrites exclusivement depuis les boutiques Apple App Store et Google Play, selon les conditions de vente accessibles dans les réglages (Conditions de vente) : prix TTC affichés en boutique, paiement géré par la boutique, résiliation depuis les réglages de votre compte boutique. L’éditeur ne collecte jamais vos coordonnées bancaires.',
    },
    {
        title: 'Support',
        body: `Une aide est disponible depuis l’application (écran d’assistance : suivi des demandes et réponses de l’équipe). Pour toute autre question : ${ID.email}. L’éditeur répond dans des délais raisonnables, sans engagement de délai ferme hors obligations légales.`,
    },
    {
        title: 'Suspension et fermeture',
        body: 'Vous pouvez supprimer votre compte à tout moment depuis le profil, après confirmation par mot de passe : le compte, ses pointages, alertes, liens, contacts, photos, ordonnances, messages vocaux, traitements et dossier santé associés sont alors définitivement supprimés, ainsi que vos demandes d’assistance. Les photos que vous avez envoyées peuvent aussi être supprimées à l’unité depuis l’album. En cas de manquement aux présentes CGU, de fraude ou d’atteinte à la sécurité, l’éditeur peut, après avertissement sauf urgence, suspendre puis clore le compte. Les journaux techniques nécessaires à la sécurité sont conservés 12 mois.',
    },
    {
        title: 'Responsabilités',
        body: 'L’éditeur fournit le service avec diligence, dans le cadre d’une obligation de moyens. Il ne saurait être tenu responsable des dommages indirects, ni des conséquences d’un mauvais usage (identifiants partagés, téléphone non sécurisé, autorisations refusées), d’une indisponibilité des réseaux, boutiques ou systèmes tiers, ou d’une intervention tardive des proches. Rien ici ne limite la responsabilité en cas de faute lourde ou dolosive, ni les droits légaux impératifs des consommateurs. Vous répondez des contenus que vous publiez et de l’usage de votre compte.',
    },
    {
        title: 'Propriété intellectuelle',
        body: `Le service, ses marques, textes, graphismes et logiciels appartiennent à ${ID.companyName} ou à ses concédants et sont protégés. Vous bénéficiez d’une licence personnelle, non exclusive et incessible d’utilisation de l’application. Toute reproduction, extraction ou réutilisation non autorisée est interdite. Vos contenus vous appartiennent, sous réserve de l’autorisation d’affichage consentie aux proches liés (voir « Contenus et conduite »).`,
    },
    {
        title: 'Données personnelles',
        body: 'Le traitement de vos données est décrit dans la politique de confidentialité (données traitées, finalités et bases juridiques, durées, sous-traitants dont l’hébergeur, transferts, sécurité, droits et exercice des droits, réclamation CNIL). En cas de contradiction sur les données, la politique de confidentialité prévaut pour ce sujet.',
    },
    {
        title: 'Modifications des conditions',
        body: 'Les présentes CGU sont versionnées ; votre acceptation est conservée avec sa date et sa version. En cas de modification substantielle, l’éditeur vous en informe dans l’application et peut exiger une nouvelle acceptation pour continuer à utiliser le service. La poursuite de l’utilisation après information vaut acceptation de la version en vigueur.',
    },
    {
        title: 'Droit applicable et litiges',
        body: `Les présentes CGU sont soumises au droit français. En cas de désaccord, contactez d’abord le support (${ID.email}) afin de rechercher une solution amiable. À défaut, vous pouvez recourir gratuitement au médiateur de la consommation désigné (${ID.mediator}) et à la plateforme européenne de règlement en ligne des litiges (https://ec.europa.eu/consumers/odr). Faute d’accord, les juridictions françaises compétentes tranchent, le consommateur conservant le choix prévu par le code de la consommation.`,
    },
    {
        title: 'Contact et date',
        body: `Éditeur et contact : ${CONTACT_LINE} Médiateur : ${ID.mediator}. Version en ligne le ${ID.documentDate}.`,
    },
];

export const salesSections: readonly SettingsInfoSection[] = [
    {
        title: 'Vendeur',
        body: `${ID.companyName}, ${ID.legalFormAndCapital}, immatriculée ${ID.registration}, siège social : ${ID.address}. Contact : ${ID.email} — ${ID.phone}.`,
    },
    {
        title: 'Offres et prix',
        body: 'Les formules Famille et Famille Plus sont décrites dans l’écran Formules (proches suivis, historique, fonctions incluses). Les prix sont exprimés en euros, toutes taxes comprises ; seuls les prix affichés par la boutique (Apple App Store ou Google Play) au moment de l’achat font foi. Le compte senior et les fonctions de base restent gratuits.',
    },
    {
        title: 'Commande et paiement',
        body: 'Les abonnements sont souscrits exclusivement depuis les boutiques Apple et Google, avec votre compte boutique et selon leurs conditions. Le paiement est débité par la boutique ; l’éditeur ne collecte ni ne conserve jamais vos coordonnées bancaires. La facture ou le reçu est fourni par la boutique.',
    },
    {
        title: 'Fourniture du service',
        body: 'L’abonnement est activé immédiatement après confirmation du paiement par la boutique. En validant l’achat à fourniture immédiate, vous consentez expressément à l’exécution avant la fin du délai de rétractation et reconnaissez perdre ce droit une fois le service fourni (contenu et service numériques, art. L221-28 du code de la consommation).',
    },
    {
        title: 'Durée, renouvellement, résiliation',
        body: 'L’abonnement est conclu pour la période choisie (mensuelle ou annuelle) puis reconduit tacitement par périodes identiques, sauf résiliation. Vous résiliez à tout moment depuis les réglages de votre compte Apple ou Google, au plus tard 24 heures avant l’échéance selon les règles de la boutique ; la résiliation prend effet à la fin de la période payée, sans remboursement au prorata. La suppression de l’application ne résilie pas l’abonnement.',
    },
    {
        title: 'Rétractation et remboursements',
        body: 'Pour un contenu ou service numérique fourni immédiatement avec votre accord exprès, le droit de rétractation de 14 jours ne s’applique pas après fourniture complète (art. L221-28). Toute demande de remboursement suit les politiques et procédures d’Apple ou de Google, seuls maîtres du paiement ; l’éditeur ne peut rembourser directement un achat en boutique.',
    },
    {
        title: 'Garanties et conformité',
        body: 'Vous bénéficiez des garanties légales de conformité des contenus et services numériques. Tout défaut (fonction payante durablement inaccessible, non-conformité à la description) peut être signalé au support ; l’éditeur remédie, réduit le prix ou rembourse selon les cas prévus par la loi, en coordination avec la boutique pour les aspects de facturation.',
    },
    {
        title: 'Support',
        body: `Assistance depuis l’application (écran d’assistance) ou par e-mail : ${ID.email}. Indiquez votre formule, la boutique utilisée et la date d’achat pour un traitement rapide.`,
    },
    {
        title: 'Données personnelles',
        body: 'La gestion des abonnements (statut, formule) est décrite dans la politique de confidentialité. Les données de paiement relèvent d’Apple et Google selon leurs propres politiques.',
    },
    {
        title: 'Médiation et litiges',
        body: `Les présentes conditions sont soumises au droit français. Après réclamation écrite restée sans réponse satisfaisante sous 60 jours, vous pouvez saisir gratuitement le médiateur de la consommation (${ID.mediator}) et la plateforme européenne de règlement en ligne des litiges (https://ec.europa.eu/consumers/odr). Faute d’accord, les juridictions françaises compétentes tranchent, le consommateur conservant le choix prévu par le code de la consommation. Version en ligne le ${ID.documentDate}.`,
    },
];

export const legalSections: readonly SettingsInfoSection[] = [
    {
        title: 'Éditeur',
        body: `${ID.companyName}, ${ID.legalFormAndCapital}, immatriculée ${ID.registration}, siège social : ${ID.address}. Contact : ${ID.email} — ${ID.phone}.`,
    },
    {
        title: 'Responsable de publication',
        body: `${ID.publicationDirector}.`,
    },
    {
        title: 'Hébergement',
        body: `API, base de données et fichiers hébergés par ${ID.hostingProvider}. Région des serveurs : ${ID.hostingRegion}.`,
    },
    {
        title: 'Contact',
        body: `Support et questions : ${ID.email}. Exercice des droits sur les données : ${ID.rightsEmail}.`,
    },
    {
        title: 'Données personnelles',
        body: 'Voir la politique de confidentialité pour les données traitées, les durées de conservation, les sous-traitants, les transferts hors Union européenne et vos droits (accès, rectification, effacement, opposition, portabilité, réclamation CNIL).',
    },
];

export const privacySections: readonly SettingsInfoSection[] = [
    {
        title: 'Responsable du traitement',
        body: `Le responsable du traitement est ${ID.companyName}, ${ID.address} (${ID.email}). Délégué à la protection des données : ${ID.dpoContact}. Pour exercer vos droits, écrivez à ${ID.rightsEmail} (voir « Exercer vos droits »).`,
    },
    {
        title: 'Données traitées',
        body: 'Compte : nom, e-mail, rôle, téléphone facultatif, photo de profil, mot de passe conservé sous forme d’empreinte irréversible, code d’invitation (senior), acceptations datées des conditions. Suivi : pointages (statut, date, note libre), agenda, demandes d’aide. Alertes : statut, message, dates, position transmise uniquement lors d’un SOS autorisé (pas de suivi continu). Santé (facultatif, voir consentement) : profil santé, traitements, prises, ordonnances, spécialistes. Échanges : photos, vocaux, légendes, expéditeur, métadonnées techniques. Contacts du senior : noms, téléphones, e-mails saisis. Assistance : tickets et messages. Technique : jetons de notification, journaux de sécurité (12 mois), mesures anti-abus pseudonymisées (2 h). Sur votre téléphone (chiffré par le système) : session, rappels de pointage et de médicaments, préférences d’affichage.',
    },
    {
        title: 'Finalités et bases juridiques',
        body: 'Comptes, rattachements, suivi, alertes, échanges et assistance : exécution du service accepté (CGU, art. 6(1)(b) RGPD). Données de santé : votre consentement explicite (art. 9(2)(a)), donné par l’acceptation des CGU puis chaque saisie volontaire, révocable par suppression. Sécurité (journalisation, lutte anti-abus, révocation de sessions) : intérêt légitime. Rappels locaux : exécution du service, traités sur l’appareil. Abonnements : exécution des CGV. Prospection : aucune, vos données ne sont ni vendues ni louées.',
    },
    {
        title: 'Destinataires et sous-traitants',
        body: `Vos contenus sont visibles par vous et vos seuls proches liés. L’équipe d’exploitation habilitée n’y accède que pour ses missions (support, sécurité), tracées au journal d’audit. Sous-traitants : ${ID.hostingProvider} (API, base, fichiers — ${ID.hostingRegion}) ; Expo (notifications push : jeton d’appareil et texte notifié, le temps de l’envoi) ; Apple et Google (acheminement des notifications, boutiques et paiements) ; Sentry si activé (rapports d’erreur avec identifiant technique seul) ; prestataire SMTP configuré par l’éditeur (e-mails de réinitialisation). Les boutiques agissent aussi pour leur propre compte (comptes Apple/Google).`,
    },
    {
        title: 'Transferts hors Union européenne',
        body: 'L’API, la base et les fichiers sont hébergés dans l’Union européenne (voir « Hébergement »). Les notifications push transitent nécessairement par Expo (États-Unis, adhésion déclarée au cadre UE–États-Unis de protection des données : https://expo.dev/privacy), puis Apple (APNs) ou Google (FCM) selon votre téléphone. Les paiements et comptes de boutique relèvent d’Apple et Google selon leurs propres politiques. Aucun autre transfert hors UE n’est mis en œuvre.',
    },
    {
        title: 'Durées de conservation',
        body: 'Compte et contenus : durée du compte, supprimés à la demande depuis le profil (compte, pointages, alertes, liens, contacts, photos, vocaux, ordonnances, traitements, dossier santé, tickets). Journaux d’audit : 12 mois glissants. Mesures anti-abus : pseudonymisées, 2 heures. Journaux techniques : 1 000 derniers événements, contenus assainis. Codes d’invitation : 7 jours. Liens de réinitialisation : 15 minutes, usage unique. Sessions : 7 jours (comptes), 30 minutes (console d’administration). Sauvegardes éventuelles : détruites à l’issue de leur cycle de rotation, 30 jours au plus.',
    },
    {
        title: 'Sécurité',
        body: 'Échanges chiffrés avec l’API (HTTPS), mots de passe hachés et jamais stockés en clair, sessions révocables (déconnexion, changement d’e-mail ou de mot de passe), contrôle d’accès par rôle vérifié à chaque requête, journalisation des actions sensibles, secrets et identifiants masqués dans les journaux, sauvegardes chiffrées chez l’hébergeur. Aucune mesure n’est infaillible : signalez toute anomalie au support.',
    },
    {
        title: 'Vos droits',
        body: 'Dans les conditions du RGPD : accès, rectification, effacement, limitation, opposition, portabilité des données fournies, retrait du consentement santé à tout moment (par suppression), directives sur le sort de vos données après décès. Le profil permet déjà de rectifier vos informations et de supprimer votre compte et vos contenus ; le surplus s’exerce par demande (voir ci-dessous). Certains droits peuvent être limités par une obligation légale ou les droits d’autrui (ex. contenus partagés visibles par vos proches).',
    },
    {
        title: 'Exercer vos droits',
        body: `Écrivez à ${ID.rightsEmail} en précisant le droit exercé et le compte concerné (e-mail du compte). Une preuve d’identité peut être demandée en cas de doute raisonnable. Réponse en principe sous un mois, deux mois au plus en cas de demande complexe. Les demandes manifestement infondées ou excessives peuvent être refusées de façon motivée.`,
    },
    {
        title: 'Réclamation auprès de la CNIL',
        body: 'Si vous estimez, après avoir contacté le responsable, que vos droits ne sont pas respectés ou que votre demande reste sans réponse, vous pouvez déposer une plainte auprès de la CNIL via son formulaire : https://www.cnil.fr/fr/plaintes. Joignez les éléments utiles, notamment la demande adressée au responsable et sa réponse éventuelle.',
    },
    {
        title: 'Mineurs',
        body: 'Le service est réservé aux 15 ans et plus ; un mineur ne s’inscrit qu’avec l’accord du titulaire de l’autorité parentale, qui exerce ses droits pour son compte. Si vous pensez qu’un compte enfant a été créé sans cet accord, signalez-le : le compte sera supprimé.',
    },
    {
        title: 'Modifications et date',
        body: `La présente politique est versionnée ; votre acceptation est conservée avec sa date et sa version. Toute modification substantielle vous est notifiée dans l’application et peut exiger une nouvelle acceptation. Version en ligne le ${ID.documentDate}.`,
    },
];
