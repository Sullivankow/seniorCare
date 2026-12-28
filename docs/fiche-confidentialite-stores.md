# Fiche confidentialité — formulaires App Store et Play Store

Aide au remplissage de la section « Sécurité des données » (Play) et des
« étiquettes nutritionnelles » (App Store). Chaque ligne est adossée au code ;
vérifier une dernière fois au moment du dépôt, après `npm run legal:check`.

## Collecte et partage par catégorie

| Catégorie store | Données | Partagées avec | Finalités | Suppression |
|---|---|---|---|---|
| Infos personnelles (nom, e-mail, téléphone) | Nom, e-mail, téléphone facultatif, photo de profil | Proches liés (nom, photo) ; OVH (hébergeur) ; Expo/Apple/Google (nom dans le texte des notifications) | Comptes, rattachements, alertes | Profil → suppression du compte |
| Photos et vidéos | Photos envoyées, légendes | Proches liés ; OVH (stockage) | Album partagé | Album (unité) ou compte |
| Fichiers et documents | Ordonnances (PDF/images) | Proches liés ; OVH | Dossier santé | Compte (ordonnances incluses) |
| Messages vocaux | Enregistrements, durées | Proches liés ; OVH | Échanges | Compte |
| Santé et bien-être | Pointages, profil santé, traitements, prises, spécialistes, messages d’alerte | Proches liés ; OVH | Suivi et dossier santé, consentement explicite | Profil ou compte |
| Position approximative | Coordonnées jointes à une alerte SOS autorisée | Proches liés ; OVH | Alerte d’urgence uniquement, pas de suivi continu | Avec l’alerte / le compte |
| Identifiants d’appareil | Jeton de notification Expo, identifiant technique Sentry | Expo, Apple/Google (push) ; Sentry si activé | Notifications, diagnostic d’erreurs | Déconnexion / désinstallation (jeton), compte (Sentry : identifiant seul) |
| Coordonnées bancaires | Aucune collectée par l’éditeur | Apple/Google (achats en boutique, pour leur propre compte) | Abonnements | Via la boutique |

Ni vente ni location de données. Pas de publicité ni de pistage publicitaire.
Pas de suivi de la position en arrière-plan (autorisation au premier plan,
uniquement lors d’un SOS).

## Réponses types aux questions des stores

- **Données chiffrées en transit** : oui (HTTPS vers l’API).
- **Suppression demandable** : oui, depuis l’application (profil → suppression
  du compte, après mot de passe) et par e-mail d’exercice des droits ; voir
  la politique de confidentialité pour les durées (audit 12 mois, sauvegardes
  30 jours au plus).
- **Comptes des enfants** : service réservé aux 15 ans et plus.
- **Données de santé** : oui, facultatives, sur consentement explicite
  (CGU + saisie volontaire), révocable par suppression.

## URL de la politique de confidentialité

Les stores exigent une URL publique : publier le texte de la politique
(mobile, écran Confidentialité) sur le site ou le centre d’aide de l’éditeur
avant le dépôt, puis renseigner l’URL dans les consoles Apple et Google.
