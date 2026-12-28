/**
 * Identité juridique unique du pack légal : SEUL fichier à renseigner avant
 * publication. Chaque valeur « À compléter ... » bloque `npm run legal:check`.
 * Les CGU, CGV, mentions légales et la politique de confidentialité lisent
 * ces constantes : aucune coordonnée n'est dupliquée dans les textes.
 */
export const LEGAL_IDENTITY = {
    /** Nom commercial du service. */
    appName: 'Izivey',
    /** Raison sociale complète de l'éditeur et vendeur, ex. « Izivey SAS ». */
    companyName: 'À compléter avant publication : raison sociale de la société éditrice',
    /** Forme juridique et capital, ex. « SAS au capital de 10 000 euros ». */
    legalFormAndCapital: 'À compléter avant publication : forme juridique et capital social',
    /** Immatriculation, ex. « RCS Paris 123 456 789 — SIRET 123 456 789 00012 — TVA FR00 123456789 ». */
    registration: 'À compléter avant publication : RCS, SIRET et numéro de TVA intracommunautaire',
    /** Siège social complet (numéro, rue, code postal, ville, pays). */
    address: 'À compléter avant publication : adresse du siège social',
    /** E-mail public de contact (support, questions). */
    email: 'À compléter avant publication : adresse e-mail de contact',
    /** Téléphone public ; facultatif si aucun accueil téléphonique. */
    phone: 'À compléter avant publication : numéro de téléphone ou mention « aucun accueil téléphonique »',
    /** Responsable de la publication (représentant légal, nom et fonction). */
    publicationDirector: 'À compléter avant publication : nom et fonction du responsable de la publication',
    /** Délégué à la protection des données, ou reprise du contact droits. */
    dpoContact:
        'À compléter avant publication : coordonnées du DPO ou, à défaut, « aucun DPO désigné — exercice des droits à l’adresse ci-dessous »',
    /** Adresse d'exercice des droits RGPD (accès, effacement, opposition...). */
    rightsEmail: 'À compléter avant publication : adresse e-mail d’exercice des droits',
    /** Hébergeur de l'API, de la base et des fichiers en production. */
    hostingProvider:
        'OVH SAS, société par actions simplifiée au capital variable, 2 rue Kellermann, 59100 Roubaix, France, RCS Lille Métropole 424 761 419',
    /** Région des serveurs (base, fichiers, sauvegardes) à confirmer dans la console OVH. */
    hostingRegion:
        'À compléter avant publication : région OVHcloud des données (recommandé : France, ex. Gravelines)',
    /** Médiateur de la consommation (nom, adresse, site) pour les litiges de vente. */
    mediator:
        'À compléter avant publication : médiateur de la consommation désigné (nom, adresse, site internet)',
    /** Date de mise en ligne des textes (JJ mois AAAA). */
    documentDate: 'À compléter avant publication : date de publication des textes',
} as const;

export type LegalIdentity = typeof LEGAL_IDENTITY;
