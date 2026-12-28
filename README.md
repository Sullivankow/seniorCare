# Izivey

Application de veille bienveillante entre des seniors et leur famille.

- Le **senior** appuie sur « Je vais bien » (ou « Pas très en forme »), ou maintient le bouton **URGENCE**.
- Sa **famille** voit l'état en **temps réel** sur son propre écran, reçoit les urgences et peut les clôturer.

| Partie     | Technologies                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------- |
| `mobile/`  | React Native · Expo SDK 58 · Expo Go · expo-router · expo-blur · TypeScript · Socket.IO client |
| `backend/` | NestJS 11 · TypeORM · PostgreSQL · JWT · Swagger · Socket.IO                                   |
| `admin/`   | React 19 · Vite 6 · Tailwind CSS 4 · TypeScript · console d'administration                     |

## État actuel du projet

### Fonctionnalités déjà présentes

- **Comptes et accès** : inscription en tant que senior ou membre de la famille, connexion par e-mail et mot de passe, déconnexion et restauration de la session au redémarrage de l'app.
- **Rôle senior** : code d'invitation unique à 6 caractères, valable 7 jours et renouvelable, pointage « Je vais bien » ou « Pas très en forme », affichage du dernier pointage et bouton SOS déclenché par un appui long de 1,5 seconde. Le senior peut annuler une alerte active.
- **Navigation et apparence** : chaque rôle dispose d'une barre d'onglets flottante avec fond flouté. Le senior accède à l'accueil, à l'agenda partagé, aux photos, aux contacts, aux réglages et au profil. La famille accède à Aujourd'hui, Famille, Agenda et Plus; les alertes et les urgences passées s'ouvrent depuis Plus. Le mode clair/sombre est mémorisé sur l'appareil.
- **Réglages** : le senior peut configurer le mode sombre, la taille du texte, le rappel quotidien de pointage et les rappels de médicaments. La famille peut configurer le mode sombre, la taille du texte et les notifications push; les notifications SOS et demandes d'aide ont des préférences séparées, actives seulement si les notifications push sont autorisées sur l'appareil. Chaque rôle voit l'état des autorisations de l'appareil utiles à ses fonctions (photos, micro et localisation côté senior; caméra et photos côté famille), sans demande système depuis les réglages; les autorisations sont demandées au moment de l'usage. Les deux rôles ont accès aux sections Sécurité et Informations, avec les pages À propos, confidentialité et mentions légales. Côté famille, les conditions d'utilisation et de vente sont des pages provisoires à compléter. Les coordonnées de l'éditeur, l'hébergement, les durées de conservation et les modalités d'exercice des droits restent à renseigner avant publication.
- **Profil et répertoire du senior** : modification du nom et de l'e-mail, changement du mot de passe avec vérification de l'ancien, récupération par e-mail avec lien temporaire, ajout/remplacement/suppression d'une photo privée et suppression du compte avec confirmation. Le senior peut aussi retirer à tout moment l'accès d'un proche déjà rattaché, gérer ses contacts personnels et contacter ses proches depuis le répertoire.
- **Rôle famille** : rattachement à un senior avec son code, tableau de bord des proches suivis, état du jour et dernière nouvelle. Les actions rapides donnent accès à l'appel, aux vocaux, aux photos, à l'agenda et à l'historique des pointages. L'historique est paginé, permet la suppression individuelle et la suppression groupée des pointages sélectionnés. Les alertes affichent les urgences actives et les signaux à surveiller; l'archive, accessible depuis **Plus → Urgences passées**, regroupe les SOS clôturés et permet leur suppression après confirmation. Depuis la fiche d'un senior, la famille peut conserver ses ordonnances et gérer ses traitements avec une dose, plusieurs horaires de prise et une consigne facultative.
- **Support utilisateurs** : les seniors peuvent envoyer une demande depuis **Réglages → Aide et contact**, les proches depuis **Plus → Aide et contact**. Chaque compte suit sa conversation et peut répondre; l'administrateur traite les tickets dans la console, change leur statut et répond. Les deux interfaces actualisent les tickets toutes les 30 secondes.
- **Agenda partagé** : calendrier mensuel commun au senior et à ses proches liés, avec navigation par mois, repères pour les tâches et rendez-vous, création depuis un jour sélectionné, modification selon les droits du compte et mise à jour en temps réel.
- **Album photo familial** : prise de photo avec l’appareil photo ou choix dans la photothèque, envoi de petits mots, grille responsive et suppression individuelle ou groupée des photos envoyées. Côté senior : onglets « Photo du jour », « Toutes » et « Souvenirs », cœur et lecture vocale des messages. L'API renvoie au plus les 100 photos les plus récentes.
- **Alertes et temps réel** : une alerte active à la fois par senior; les pointages, nouvelles alertes, clôtures, suppressions, changements d'agenda, messages vocaux et mises à jour photo sont transmis aux appareils connectés concernés via Socket.IO. Le tableau de bord affiche une alerte urgente immédiatement.
- **Notifications push** : le senior reçoit une notification push lorsqu'un proche ajoute une photo; les proches peuvent activer séparément les alertes SOS et les demandes d'aide. Le réglage principal contrôle la permission système et l'inscription du jeton push; les préférences de catégorie sont enregistrées sur le compte famille et restent sans effet tant que le réglage principal est coupé. Les messages vocaux ne déclenchent pas de push lorsque l'application est fermée.
- **Protection des données** : mots de passe hachés (12 caractères minimum pour les nouveaux mots de passe), JWT de 7 jours révocables au changement ou à la réinitialisation du mot de passe, limitation des tentatives sensibles, vérification du compte et du rattachement famille-senior à chaque accès, et contrôle du contenu réel des fichiers envoyés (photos, vocaux, ordonnances) avant stockage.

### Systèmes et outils en place

- **Application mobile** : React Native avec Expo et Expo Router; interfaces distinctes selon le rôle; session conservée dans le stockage sécurisé du téléphone (`SecureStore`). Le choix clair/sombre est centralisé dans `AppearanceContext` et persisté localement (`SecureStore` sur mobile, `localStorage` sur le web).
- **API** : NestJS avec routes REST sous `/api`, validation des entrées et documentation interactive Swagger sous `/docs`.
- **Base de données** : PostgreSQL, base `izivey`, accès via TypeORM. Les tables sont synchronisées au démarrage selon la configuration `DB_SYNCHRONIZE`. Pour une base existante avec `DB_SYNCHRONIZE=false`, exécutez `backend/sql/create-support-tickets.sql` afin d'activer le support, `backend/sql/add-user-active-status.sql` pour la gestion de l'état des comptes, `backend/sql/create-audit-events.sql` pour le journal d'audit, `backend/sql/create-admin-settings.sql` pour les réglages de la console et `backend/sql/add-beta-and-subscription-access.sql` pour les droits bêta et abonnement, `backend/sql/add-subscription-plan.sql` pour la formule souscrite, `backend/sql/add-family-push-preferences.sql` pour les préférences de notifications de la famille, et `backend/sql/create-monitoring-events.sql` pour le journal de supervision.
- **Communication instantanée** : Socket.IO, namespace `/realtime`, authentifié avec le JWT. Cela nécessite que l'app soit connectée; ce ne sont pas des notifications lorsque l'app est fermée. Sans `REDIS_URL`, le temps réel reste en mémoire locale (dev et mono-instance) ; avec `REDIS_URL`, les rooms et émissions sont partagées entre instances via l'adaptateur Redis, et un Redis injoignable fait échouer le démarrage plutôt que de perdre des évènements en silence. Avec plusieurs répliques, gardez des sessions persistantes (sticky sessions) côté répartiteur de charge pour le transport polling.
- **Développement local** : démarrage de l'API et de l'app Expo documenté ci-dessous; testable avec deux comptes et deux appareils ou émulateurs.
- **CORS** : en développement, les origines sont ouvertes par défaut pour Expo Go. En production, renseignez `CORS_ORIGINS` avec les origines web exactes, séparées par des virgules; sans valeur, les requêtes web cross-origin sont bloquées. Les clients mobiles natifs ne dépendent pas de CORS.

### Pas encore implémenté ou à terminer

- Notifications push pour les nouveaux messages vocaux lorsque l'application est fermée.
- Rappel distant à la famille si le senior n'a pas pointé.
- Finaliser et faire vérifier les mentions légales, la politique de confidentialité et les conditions d'utilisation; rédiger les conditions de vente avant toute offre payante.
- Étendre les tests backend ciblés existants; les tests d'intégration/e2e et le déploiement de production restent à mettre en place.

---

## 1. Démarrage rapide

### Prérequis

- Node.js 20.19 ou plus récent (ESLint 10)
- PostgreSQL lancé en local (utilisateur `postgres`)
- L'app **Expo Go** à jour sur votre téléphone (compatible SDK 58)
- Le PC et le téléphone sur le **même Wi-Fi**

### Étape 1 : la base de données

```bash
psql -U postgres -f backend/sql/init.sql      # crée la base "izivey"
```

(ou, dans pgAdmin : `CREATE DATABASE izivey;`). Les **tables sont créées automatiquement** au premier démarrage de l'API.

### Étape 2 : l'API

```bash
cd backend
npm install
npm run start:dev
```

- API : http://localhost:3000/api
- **Swagger : http://localhost:3000/docs** (bouton « Authorize » → coller le token reçu au login)

Les identifiants PostgreSQL sont dans `backend/.env` (jamais commité). Modèle : `backend/.env.example`.

### Étape 3 : l'application mobile

```bash
cd mobile
npm install
npx expo start
```

Scannez le QR code avec Expo Go. L'app **détecte toute seule l'IP de votre PC** pour joindre l'API (voir `mobile/src/config.ts`).

> Si le téléphone n'arrive pas à joindre l'API : autorisez le port **3000** dans le pare-feu Windows/macOS, ou forcez l'adresse dans `mobile/.env` : `EXPO_PUBLIC_API_URL=http://IP_DE_VOTRE_PC:3000`.

### Étape 4 : la console d'administration (facultatif)

```bash
cd admin
cp .env.example .env.local   # puis renseignez VITE_API_URL=http://localhost:3000/api
npm install
npm run dev
```

Ouvrez l'adresse affichée par Vite. Créez le premier compte admin depuis l'écran de connexion avec la clé `ADMIN_REGISTRATION_KEY` configurée côté API (voir `admin/README.md`).

### Vérifications TypeScript

Depuis `mobile/` ou `backend/`, lancez `npm run typecheck` pour vérifier les types sans générer de fichiers. Le backend se compile avec `npm run build` depuis `backend/`; la console admin se vérifie et se construit avec `npm run build` depuis `admin/` (types puis bundle Vite).

### Tests, lint et intégration continue

Depuis `backend/`, `npm test` lance les tests unitaires ciblés sur les autorisations famille-senior, les sessions JWT, l'authentification, la récupération du mot de passe, l'enregistrement des ordonnances, la validation des signatures de fichiers envoyés, les suppressions de compte, l'audit best-effort, les tickets de support, la position des alertes, les sondes de santé, le journal de supervision, les pointages et les photos familiales. `npm run test:coverage` affiche les mesures sans imposer de seuil global. Depuis `mobile/`, `npm test` lance les tests des parcours critiques avec Jest et React Native Testing Library : inscription, pointage, SOS (appui long puis annulation), envoi de photo et abonnement. Depuis `admin/`, `npm test` lance les tests Vitest : connexion, alertes de la page santé, client API et utilitaires d’affichage. Depuis `backend/`, `mobile/` et `admin/`, `npm run lint` applique ESLint et les règles de base TypeScript; le mobile et l'admin vérifient aussi les règles essentielles des hooks React. Le workflow `.github/workflows/quality.yml` exécute le lint, les tests et les vérifications TypeScript des trois applications, plus les builds backend et admin, sur chaque push et pull request.

### Mot de passe oublié

La récupération est disponible sur l’écran de connexion pour les comptes senior et famille, sans service tiers payant obligatoire. L’API génère un jeton aléatoire valable 15 minutes, conserve uniquement son empreinte SHA-256 en base et invalide automatiquement le jeton après utilisation ou expiration.

L’envoi utilise SMTP via les variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` et `MAIL_FROM` de `backend/.env`. Le lien cible peut être ajusté avec `PASSWORD_RESET_URL` (`izivey://reset-password` par défaut). Vous pouvez utiliser votre propre serveur SMTP ou un fournisseur adapté. Si SMTP n’est pas configuré (ou sans expéditeur `MAIL_FROM`), l’API répond 503 pour tout le monde plutôt qu’un succès mensonger; le lien n’est jamais écrit dans les journaux. Quand l’envoi est possible, l’API renvoie la même réponse que le compte existe ou non.

Avec `DB_SYNCHRONIZE=false`, exécutez une fois `backend/sql/create-password-reset-fields.sql` et `backend/sql/phase-2-auth-hardening.sql`. Les routes publiques sont `POST /api/auth/forgot-password` et `POST /api/auth/reset-password`.

### Accès bêta et abonnements

Pour une base existante avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/add-beta-and-subscription-access.sql` puis `psql -U postgres -d izivey -f backend/sql/add-subscription-plan.sql` avant de redémarrer l'API. Ces migrations ajoutent l'activation bêta individuelle (30 jours), le statut d'abonnement et la formule souscrite utilisés par les droits premium.

### Formules de l'espace Famille

Le senior reste gratuit. Chaque compte famille dispose d'une formule effective, calculée par l'API : bêta active → Famille Plus, abonnement actif → formule souscrite, sinon Essentiel. La sécurité (SOS, urgences) ne dépend d'aucune formule.

| Formule | Prix mensuel | Prix annuel | Proches suivis | Historique | Contenu |
| ------- | ------------ | ----------- | -------------- | ---------- | ------- |
| Essentiel | Gratuit | Gratuit | 1 | 7 jours | Pointages temps réel, SOS, tableau de bord |
| Famille | 6,99 € | 69,99 € | 3 | 12 mois | + agenda partagé, photos, vocaux, demandes d'aide |
| Famille Plus | 9,99 € | 99,99 € | Illimités | Illimité | + traitements, ordonnances, fiche santé PDF, spécialistes |

- **Source unique** : `backend/src/common/subscription-plans.ts` définit prix, plafonds et résolution (`PLAN_CATALOG`, `resolvePlan`). L'app mobile affiche ce catalogue via `GET /api/subscription/plans` (public) au lieu de dupliquer les prix.
- **Enforcement serveur** : `RequirePlan("FAMILLE" | "FAMILLE_PLUS")` protège les contrôleurs payants (l'alias `PremiumAccessGuard` vaut le niveau Famille) ; le service famille plafonne les rattachements (`PLAN_LIMIT_REACHED`), borne l'historique et réserve l'agenda du tableau de bord aux formules payantes. La formule ride sur la session JWT existante, sans requête supplémentaire.
- **Écran mobile** : `mobile/app/(family)/subscription.tsx` affiche les trois formules avec bascule mensuel/annuel et formule actuelle ; les boutons de souscription affichent un message d'attente tant que les achats ne sont pas configurés.
- **Console admin** : la fiche compte affiche le statut, la formule souscrite et la formule effective, avec attribution manuelle (`PATCH /api/admin/users/:id/subscription`, audité) en attendant les notifications serveur Apple/Google.
- **Reste à faire** : intégration des achats (Apple App Store / Google Play, webhooks serveur), conditions de vente, puis partage d'un abonnement à tout le cercle familial (aujourd'hui : un abonnement par compte aidant).

### Connexion et session

Le mot de passe n'est jamais conservé par l'application. Seul le jeton de session révocable est stocké dans `SecureStore` sur iOS et Android. Les anciens mots de passe mémorisés par une version précédente sont supprimés au démarrage. Le mot de passe peut être affiché temporairement pendant sa saisie avec l’icône œil. Les nouveaux mots de passe doivent contenir entre 12 et 128 caractères. Après un changement de mot de passe, la session courante est fermée; un changement ou une réinitialisation invalide les autres jetons déjà émis. Changer son adresse e-mail révoque aussi les sessions : reconnectez-vous ensuite.

Les codes d'invitation sont valides 7 jours; le senior peut les renouveler depuis son profil. Un proche déjà relié peut aussi partager le code depuis **Famille → Le cercle de… → Inviter un autre aidant**. Si le code a expiré, l'API en crée un nouveau; les liens déjà établis restent actifs. La personne invitée doit créer son propre compte Famille puis saisir le code via **Plus → Ajouter un proche**. Le code donne accès aux données partagées du senior : ne le transmettre qu'à une personne de confiance. Depuis son répertoire, le senior peut retirer un proche; ses prochains appels API sont refusés et son appareil est aussitôt retiré du flux temps réel.

Les tentatives de connexion (5 par 15 minutes), d'inscription (5 par heure), de récupération de mot de passe (3 par 15 minutes), de validation d'un lien de réinitialisation (5 par 15 minutes) et de saisie d'un code (5 par 15 minutes) sont limitées par adresse IP. Les créations de pointage (20 par heure) et d'alerte SOS (10 par heure) sont limitées par compte, avec des seuils larges devant un usage normal ; en cas de dépassement, l'application affiche le message du serveur (« Trop de tentatives. Réessayez plus tard. »). Les compteurs sont conservés dans PostgreSQL et partagés entre les instances du backend.

En cas de blocage de connexion, l'API renvoie le délai restant dans `Retry-After`. L'écran de connexion affiche un compte à rebours et désactive le bouton jusqu'à la fin de ce délai.

Le changement de mot de passe est disponible aux deux rôles et ferme la session courante après révocation des jetons précédents. Avec `DB_SYNCHRONIZE=false`, exécutez `psql -U postgres -d izivey -f backend/sql/phase-2-auth-hardening.sql` avant de redémarrer l'API; la migration ajoute la version de session, l'expiration des codes et la table de limitation des tentatives. Les codes déjà actifs au moment de la migration expirent au bout de 7 jours.

### Messages vocaux

Le senior peut enregistrer un message de 60 secondes maximum après avoir accordé l'autorisation du microphone. À l'ouverture de l'enregistreur, l'app vérifie l'autorisation sans la demander immédiatement; un premier refus permet une nouvelle demande depuis l'écran, tandis qu'un blocage permanent propose d'ouvrir directement les réglages du téléphone. L'API limite les fichiers à 5 Mo et ne les sert qu'après vérification du JWT et du lien famille-senior. Les familles connectées reçoivent l'événement en temps réel ; les notifications push lorsque l'app est fermée ne sont pas incluses.

En développement, `VOICE_STORAGE_DRIVER=local` stocke les fichiers dans `backend/uploads/voice-messages/`. Pour plusieurs instances backend, utilisez un stockage objet partagé avec `VOICE_STORAGE_DRIVER=s3` et configurez les variables `VOICE_S3_*` de `backend/.env.example`. Avec `DB_SYNCHRONIZE=false`, exécutez `backend/sql/create-voice-messages.sql` une fois.

### Album photo familial

Un proche lié peut prendre une photo avec l'appareil photo du téléphone ou en choisir une dans la photothèque, puis ajouter un petit mot, une date de souvenir ou la marquer comme photo surprise du jour. Au premier appui sur « Prendre une photo », l'application demande l'autorisation caméra; un refus laisse le choix de la photothèque disponible. Dans l'album famille, les photos sont présentées en grille; une photo peut être ouverte puis supprimée seule, ou plusieurs photos peuvent être cochées et supprimées en une opération. Seul le compte qui a envoyé les photos peut les supprimer. Côté senior, l'album affiche une grille responsive virtualisée avec les onglets « Photo du jour », « Toutes » et « Souvenirs »; il est possible d'ouvrir une photo en grand, d'aimer ou retirer son cœur et d'écouter les petits mots. Les photos sont privées et ne sont délivrées qu'après vérification du JWT et du lien famille-senior; la suppression se propage en temps réel aux appareils liés lorsque l'application est ouverte. Le senior reçoit aussi une notification push lorsqu'une photo lui est envoyée.

La configuration `expo-image-picker` dans `mobile/app.json` déclare les textes des demandes d'accès à la caméra et à la photothèque. Après une modification de ces permissions, reconstruisez l'application native de développement ou de production pour appliquer les textes système.

Les fichiers sont stockés localement dans `backend/uploads/family-photos/` par défaut. En production, configurez le stockage S3 partagé avec `MEDIA_STORAGE_DRIVER=s3` et les variables `MEDIA_S3_*` ; les anciennes variables `VOICE_S3_*` restent acceptées pour compatibilité. Si `DB_SYNCHRONIZE=false`, exécutez `backend/sql/create-family-photos.sql` une fois.

### Répertoire du senior

Les proches liés apparaissent automatiquement dans le répertoire du senior; celui-ci peut aussi rechercher ses contacts par nom, téléphone ou e-mail, ajouter des contacts personnels, modifier leurs coordonnées ou les supprimer après confirmation. Il peut lancer un appel ou un e-mail depuis son téléphone. Si `DB_SYNCHRONIZE=false`, exécutez `backend/sql/create-senior-contacts.sql` une fois.

### Agenda partagé et tableau de bord famille

Chaque proche suivi affiche son dernier pointage, les alertes actives, les tâches du jour et ses rendez-vous à venir. Dans **Agenda partagé**, le senior et ses proches liés naviguent dans un calendrier mensuel commun et consultent les tâches et rendez-vous de chaque jour. Le formulaire de création reprend le jour sélectionné. La famille peut modifier tous les événements; le senior peut modifier ou supprimer les siens et marquer une tâche partagée comme terminée. Un événement peut inclure une durée, un lieu, un spécialiste, un accompagnant et des notes. Les changements sont diffusés en temps réel. Pour une base existante avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/extend-daily-items-calendar.sql`; pour une nouvelle base, `backend/sql/create-daily-items.sql` crée directement les colonnes du calendrier.

Depuis **Demander de l'aide**, le senior choisit rapidement parmi les courses, un trajet, le ménage, la pharmacie, un rendez-vous, une visite ou une autre demande, puis sélectionne le proche destinataire. Celui-ci reçoit une notification push et peut choisir un jour ou refuser la demande depuis l’onglet **Demandes** de la navigation famille. Une demande acceptée devient une tâche dans l’agenda partagé. Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/create-help-requests.sql`.

### Soins et traitements

Dans **Services → Soins et traitements**, un proche lié peut ajouter un médicament, préciser la dose à chaque prise, sélectionner les heures proposées (matin, midi, soir, coucher) ou saisir une autre heure au format `HH:mm`, puis ajouter une consigne facultative. Un traitement existant peut être modifié depuis son icône crayon; pour le supprimer, faites glisser sa carte vers la gauche puis confirmez. Les horaires sont enregistrés en heure locale et triés; plusieurs proches voient le même dossier. Le senior peut activer **Réglages → Notifications → Rappels de médicaments** : l'application programme localement les prises à venir sur sept jours, puis réconcilie ce planning à son ouverture et à son retour au premier plan. Le rappel ouvre **Mes prises du jour**, où le senior peut toucher **Pris**; la confirmation est enregistrée par l'API avec une contrainte unique par médicament, date et horaire. Les notifications nécessitent l'autorisation du téléphone et sont disponibles sur iOS/Android; les changements faits par la famille sont repris lors de la prochaine synchronisation de l'application du senior. Cette fonction aide au suivi et ne remplace ni l'ordonnance ni un avis médical. Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/create-medications.sql`, puis `psql -U postgres -d izivey -f backend/sql/create-medication-intakes.sql`.

### Médecins spécialistes

Dans **Services → Médecins spécialistes**, les proches liés peuvent ajouter, modifier ou supprimer les coordonnées d'un professionnel : nom, spécialité, téléphone, e-mail, cabinet, adresse et notes pratiques. Les numéros, adresses et e-mails sont directement actionnables depuis la fiche. Le répertoire est partagé entre les proches autorisés et reste privé au senior concerné. Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/create-specialists.sql`.

### Informations du proche

La fiche **Informations du proche**, affichée en premier dans Services, permet aux proches liés de partager la date de naissance (l'âge est calculé), la taille, le poids, le groupe sanguin, les allergies, les pathologies et antécédents, les besoins de mobilité et de communication, les consignes d'urgence, un contact d'urgence et les références d'assurance facultatives. Les champs sont tous facultatifs; traitements et médecins restent dans leurs dossiers dédiés. Avant l'export, une prévisualisation récapitule la fiche; le proche peut ensuite l'ouvrir dans l'aperçu d'impression du téléphone pour l'enregistrer en PDF ou la partager. Sur le web, une fenêtre d'impression dédiée permet d'enregistrer le PDF. Les données sont saisies par la famille, qui doit les tenir à jour. Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/create-health-profiles.sql`.

### Profil du senior

Le senior peut modifier son nom et son e-mail, ajouter/remplacer/supprimer sa photo de profil privée, changer son mot de passe en saisissant l'ancien, et supprimer définitivement son compte après confirmation par mot de passe. Les comptes famille disposent des mêmes réglages de nom, e-mail, photo de profil et mot de passe depuis leur écran profil. Un compte famille peut aussi supprimer son compte : la suppression retire dans une transaction ses rattachements, les photos et ordonnances qu'il a envoyées, ses tickets de support, ses jetons push et les demandes d'aide qui lui étaient adressées. Les données des seniors suivis sont conservées; seule l'attribution des alertes traitées au compte effacé est retirée. Les photos de profil acceptent JPEG, PNG et WebP jusqu'à 12 Mio; elles sont servies uniquement au senior connecté. En stockage local, elles vont dans `backend/uploads/profile-photos/` par défaut (`PROFILE_STORAGE_DIR` permet de changer le répertoire). Le stockage S3 partagé se configure avec `MEDIA_STORAGE_DRIVER=s3` et les variables `MEDIA_S3_*`.

La suppression retire dans une transaction le compte senior, ses pointages, alertes, liens, contacts, photos familiales, ordonnances et messages vocaux, ainsi que son agenda, ses traitements et confirmations de prise, ses spécialistes, sa fiche santé, ses demandes d’aide, ses tickets de support et ses jetons push. Le retrait des fichiers du stockage est ensuite tenté; tout échec est inscrit dans les journaux du backend. Avec `DB_SYNCHRONIZE=false`, exécutez une fois la migration depuis la racine du dépôt : `psql -U postgres -d izivey -f backend/sql/create-user-profile-fields.sql`. Pour activer le dossier des ordonnances sur une base existante, exécutez également `psql -U postgres -d izivey -f backend/sql/create-prescriptions.sql`.

### Rappel quotidien de pointage

Le senior peut activer ou désactiver le rappel et choisir son heure dans **Paramètres → Pointage** (20 h par défaut). Une notification locale est programmée à l'heure choisie les jours où aucun pointage n'est enregistré; elle affiche le badge système. Un pointage réussi retire le rappel livré et son badge. Le réglage et les notifications sont propres au compte sur cet appareil. L'app maintient un horizon de 30 jours, renouvelé à son ouverture, sans requête réseau périodique ni tâche serveur.

### Push de nouvelles photos

Quand un proche ajoute une photo, le senior reçoit une notification push et une pastille rouge sur l'onglet **Photos**; la pastille reste visible jusqu'à l'ouverture de l'album. Les jetons Expo sont associés au compte connecté et supprimés à la déconnexion. L'envoi distant nécessite une installation native (pas Expo Go sur Android), un projet EAS et les identifiants APNs (iOS) / FCM v1 (Android) configurés dans EAS. Après `eas init`, conserver `extra.eas.projectId` dans la configuration Expo. Si `DB_SYNCHRONIZE=false`, exécuter une fois `psql -U postgres -d izivey -f backend/sql/create-push-tokens.sql`.

### Notifications push famille pour les urgences

Le réglage **Notifications push** demande la permission système et active l'inscription du jeton du compte connecté. Côté famille, les interrupteurs **Alertes d’urgence (SOS)** et **Demandes d’aide** règlent chaque catégorie indépendamment sur tous les appareils du compte. Ils sont désactivés tant que le réglage principal est coupé ou que la permission système est refusée, afin qu'aucune catégorie ne paraisse active sans pouvoir recevoir d'alerte. Toucher une notification d'urgence ouvre l'historique du senior et met en évidence l'alerte concernée. Les échecs Expo sont journalisés sans retarder l'enregistrement du SOS; les jetons rejetés avec `DeviceNotRegistered` sont supprimés. Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/add-family-push-preferences.sql`.

Pour publier les notifications, associez d'abord l'application au projet EAS avec `cd mobile && npx eas-cli@latest init`; la commande inscrit `extra.eas.projectId` dans `app.json`. `EXPO_PUBLIC_EAS_PROJECT_ID` dans l'environnement de build EAS (ou `mobile/.env`) peut aussi servir à fournir ou remplacer cet ID. Configurez ensuite les identifiants de notification Android FCM v1 (téléversez la clé JSON du compte de service Firebase) et les identifiants APNs iOS dans les identifiants du projet EAS. Ces identifiants sont des secrets et ne doivent pas être ajoutés au dépôt. Refaite ensuite une installation native : un build antérieur à la configuration ne recevra pas les push. Une installation native de développement ou de production est nécessaire; Expo Go ne permet pas de valider l'envoi distant réel.

### Sécurité

Dans **Paramètres → Sécurité → Appareils connectés**, le senior et la famille peuvent consulter les informations disponibles pour leur session sur l’appareil actuel : système, version de l’application et état de connexion. Cette première version reste locale et ne suggère aucun registre d’appareils distant tant que le backend ne gère pas plusieurs sessions révoquées.

### Supervision et alertes

L'API expose deux sondes publiques sans authentification pour les reverse proxies et la supervision externe (Uptime Kuma, etc.) : `GET /health` (vivacité : le processus répond) et `GET /health/ready` (aptitude : répond 200 si PostgreSQL répond, 503 sinon). Aucune donnée sensible n'y figure.

Les erreurs serveur (HTTP 5xx) sont enregistrées dans la table `monitoring_events` (rétention des 1000 plus récentes, messages assainis) et remontées à Sentry si `SENTRY_DSN` est configuré côté API (`backend/.env`, `SENTRY_ENVIRONMENT` pour l'environnement). Sans DSN, Sentry reste inactif et les erreurs restent visibles dans les logs et la console. L'app mobile remonte ses crashs à Sentry via `EXPO_PUBLIC_SENTRY_DSN` (build natif requis, inactif sous Expo Go) ; le compte connecté est associé aux erreurs pour faciliter le diagnostic.

La console admin affiche ces alertes dans **Santé du service → Alertes techniques** : erreurs des 15 dernières minutes et 24 dernières heures, puis la liste des événements persistés. L'état global passe en « Dégradé » à partir de 5 erreurs en 15 minutes. Les notifications e-mail/Slack se configurent dans le projet Sentry (règles d'alerte). Avec `DB_SYNCHRONIZE=false`, exécutez une fois `psql -U postgres -d izivey -f backend/sql/create-monitoring-events.sql`.

### Accessibilité

Dans **Paramètres → Accessibilité**, le senior peut choisir une taille de texte standard, grande ou très grande. Le réglage est appliqué globalement aux libellés, commandes et champs de saisie, puis conservé localement sur l’appareil.

### Tester le scénario complet

1. Sur un premier appareil (ou l'émulateur) : **créer un compte « senior »** → un **code à 6 caractères** s'affiche.
2. Sur un second appareil : **créer un compte « proche »** → « Ajouter un proche » → saisir le code.
3. Depuis **Famille → Le cercle de…**, le proche déjà relié touche **Inviter un autre aidant** et partage le code. Le nouvel aidant crée son propre compte et le saisit dans **Plus → Ajouter un proche**.
4. Le senior appuie sur **Je vais bien** : la carte du proche passe au vert **instantanément**.
5. Le senior **maintient URGENCE** 1,5 s : le proche reçoit une pop-up et la carte passe au rouge. Le proche peut « Marquer comme traitée ».
6. L'urgence clôturée apparaît dans **Plus → Urgences passées**; le proche peut la supprimer après confirmation.
7. Dans **Aujourd'hui**, ouvrir **Historique** depuis les actions rapides pour parcourir, sélectionner puis supprimer un ou plusieurs pointages.

Au déclenchement du SOS, l’alerte part immédiatement; l’application demande ensuite l’autorisation de localisation au premier plan et, si elle est accordée avec une position disponible sous 8 secondes, les coordonnées sont attachées à l’alerte (`PATCH /api/alerts/:id/position`) et les proches peuvent ouvrir la carte depuis le tableau de bord ou l’historique. En cas de refus, d’indisponibilité du GPS ou de délai dépassé, l’alerte reste envoyée sans position. Aucune localisation n’est demandée au lancement ni suivie en arrière-plan. Après modification de la configuration du plugin, reconstruisez les applications natives de production ou de développement.

Astuce : vous pouvez aussi jouer le rôle d'un des deux avec Swagger (`POST /api/checkins`) pour voir le temps réel sur le téléphone.

---

## 2. Architecture

### Backend (`backend/src`)

Un **module NestJS par domaine métier**, chacun avec son entité, service, contrôleur et DTO.

```
src/
├── main.ts                 Bootstrap : préfixe /api, validation, Swagger
├── app.module.ts           Connexion PostgreSQL + assemblage des modules
├── common/                 Guards JWT/rôles/débit, décorateurs, enum Role
├── auth/                   Inscription, connexion, stratégie JWT, réinitialisation du mot de passe
├── admin/                  Console : comptes, audit, tickets, santé du service, réglages
├── users/                  Comptes, profils seniors, authentification des modifications et photo privée
├── links/                  Rattachement famille ↔ senior et répertoire de contacts du senior
├── checkins/               Pointages « Je vais bien » (côté senior)
├── alerts/                 Alertes d'urgence : création, clôture
├── family/                 Tableau de bord famille (agrège users + checkins + alerts)
├── daily-planner/          Tâches et rendez-vous de l'agenda partagé
├── voice-messages/         Enregistrement, liste familiale et lecture protégée des messages
├── photos/                 Album familial privé, réactions et flux image authentifié
├── push-notifications/     Enregistrement des appareils et push Expo pour les nouvelles photos
├── realtime/               Passerelle Socket.IO (rooms par senior)
├── medications/            Dossier partagé des traitements et horaires de prise
├── prescriptions/          Documents d'ordonnance privés
├── specialists/            Répertoire privé des spécialistes par senior
├── health-profile/         Fiche santé privée partagée avec les proches liés
├── support/                Tickets, échanges privés et traitement par l'administration
├── health/                 Contrôles de santé de l'instance (versions, push, stockage, logs)
├── security/               Centre de sécurité du compte et appareils
├── media/                  Stockage des fichiers privés (local ou S3)
└── diagnostics/            Journalisation structurée des erreurs serveur
```

**Temps réel** : namespace Socket.IO `/realtime`. À la connexion (JWT dans `auth.token`), le senior rejoint sa room `senior:<id>` et chaque proche rejoint les rooms des seniors qu'il suit. Les services diffusent les pointages, alertes, messages vocaux, photos et réactions photo ; seules les personnes concernées les reçoivent.

**Sécurité** : mots de passe hachés (bcrypt), JWT de 7 jours vérifiés contre le compte et sa version de session, révocation des sessions au changement ou à la réinitialisation du mot de passe, limitation PostgreSQL des tentatives sensibles, routes protégées par rôle et par rattachement famille-senior (403 sinon), validation stricte des entrées.

**Uploads** : chaque fichier reçu (photo familiale, photo de profil, message vocal, ordonnance) passe deux contrôles avant stockage — le type MIME annoncé, puis la signature réelle du contenu (magic bytes : JPEG, PNG, WebP, PDF avec version, conteneur MP4/M4A, WebM, AAC). Un exécutable renommé en `.png` ou un contenu qui ne correspond pas au format annoncé est rejeté en 400. La vérification ne lit que les 16 premiers octets du fichier temporaire, et le nettoyage de ce fichier est garanti même en cas d'erreur. Code partagé : `backend/src/common/upload/`.

### Principales routes (détail et essais dans Swagger)

| Méthode | Route                                                    | Rôle             | Description                                                 |
| ------- | -------------------------------------------------------- | ---------------- | ----------------------------------------------------------- |
| POST    | `/api/auth/register` · `/api/auth/login`                 | public           | Compte / connexion                                          |
| POST    | `/api/auth/forgot-password`                              | public           | Demander un lien de réinitialisation                        |
| POST    | `/api/auth/reset-password`                               | public           | Réinitialiser avec un jeton temporaire                      |
| GET     | `/api/users/me`                                          | connecté         | Profil du compte connecté                                   |
| GET     | `/api/admin/users?page=1&limit=20`                      | admin            | Rechercher et paginer les comptes Senior/Famille            |
| GET     | `/api/admin/users/:id`                                   | admin            | Voir le profil non médical et les rattachements             |
| PUT     | `/api/admin/users/:id`                                   | admin            | Modifier nom, e-mail et téléphone                           |
| PATCH   | `/api/admin/users/:id/status`                            | admin            | Désactiver/réactiver et révoquer les sessions               |
| PATCH   | `/api/admin/users/:id/role`                              | admin            | Changer entre Senior et Famille avec contrôles métier        |
| DELETE  | `/api/admin/users/:id`                                   | admin            | Supprimer le compte et ses données associées                 |
| POST    | `/api/support/tickets`                                   | senior / famille | Créer une demande de support                                 |
| GET     | `/api/support/tickets/me`                                | senior / famille | Lister ses tickets et leur dernier échange                   |
| GET     | `/api/support/tickets/me/:id`                            | senior / famille | Lire un ticket appartenant au compte                         |
| POST    | `/api/support/tickets/me/:id/replies`                    | senior / famille | Répondre à un ticket non résolu                              |
| GET     | `/api/admin/support/tickets?status=ALL`                  | admin            | Lister jusqu'à 200 tickets                                   |
| GET     | `/api/admin/support/tickets/:id`                         | admin            | Lire le ticket et son auteur                                 |
| POST    | `/api/admin/support/tickets/:id/replies`                 | admin            | Répondre à l'utilisateur                                    |
| PATCH   | `/api/admin/support/tickets/:id/status`                  | admin            | Changer le statut du ticket                                  |
| PUT     | `/api/users/me`                                          | senior / famille | Modifier son nom et son e-mail                              |
| POST    | `/api/users/me/password`                                 | senior / famille | Changer le mot de passe                                     |
| POST    | `/api/users/me/photo` · `GET/DELETE /api/users/me/photo` | senior / famille | Gérer et lire sa photo privée                               |
| DELETE  | `/api/users/me`                                          | senior / famille | Supprimer son compte et ses données                         |
| POST    | `/api/checkins`                                          | senior           | « Je vais bien » / « Pas très en forme »                    |
| GET     | `/api/checkins/me/last`                                  | senior           | Dernier pointage                                            |
| POST    | `/api/alerts`                                            | senior           | Déclencher une urgence                                      |
| GET     | `/api/alerts/me/active`                                  | senior           | Alerte active                                               |
| PATCH   | `/api/alerts/:id/position`                               | senior           | Attacher la position GPS après l'envoi                      |
| POST    | `/api/alerts/:id/resolve`                                | senior / famille | Clôturer une alerte                                         |
| POST    | `/api/family/seniors`                                    | famille          | Suivre un senior (code)                                     |
| GET     | `/api/family/seniors`                                    | famille          | Tableau de bord                                             |
| GET     | `/api/family/alerts/archive`                             | famille          | Urgences traitées des seniors suivis                        |
| GET     | `/api/family/seniors/:id/checkins?offset=0&limit=50` · `/alerts` | famille     | Historiques; pointages paginés (limite maximale : 100)      |
| DELETE  | `/api/family/seniors/:id/checkins/:checkInId`             | famille          | Supprimer un pointage                                       |
| DELETE  | `/api/family/seniors/:id/checkins`                        | famille          | Supprimer jusqu'à 100 pointages (`{ "ids": [...] }`)       |
| DELETE  | `/api/family/seniors/:seniorId/alerts/:alertId`          | famille          | Supprimer une urgence traitée d'un senior suivi             |
| GET/POST | `/api/family/seniors/:id/daily-items`                   | famille          | Consulter une période (`from`/`to`) ou ajouter un élément  |
| PATCH/DELETE | `/api/family/seniors/:id/daily-items/:itemId`       | famille          | Modifier ou supprimer un événement partagé                 |
| GET/POST | `/api/senior/daily-items`                                | senior           | Consulter une période (`from`/`to`) ou ajouter un élément  |
| PATCH/DELETE | `/api/senior/daily-items/:itemId`                     | senior           | Modifier ou supprimer ses événements; terminer une tâche  |
| GET     | `/api/links/me/contacts`                                 | senior           | Lister les contacts                                         |
| POST    | `/api/links/me/contacts`                                 | senior           | Ajouter un contact                                          |
| PATCH   | `/api/links/me/contacts/:id`                             | senior           | Modifier un contact personnel                               |
| DELETE  | `/api/links/me/contacts/:id`                             | senior           | Supprimer un contact personnel                              |
| GET     | `/api/family/seniors/:id/photos`                         | famille          | Lister les photos                                           |
| GET/POST | `/api/family/seniors/:id/medications`                  | famille          | Lister ou ajouter les traitements et leurs horaires        |
| PATCH   | `/api/family/seniors/:id/medications/:medicationId`     | famille          | Modifier un traitement                                     |
| DELETE  | `/api/family/seniors/:id/medications/:medicationId`     | famille          | Supprimer un traitement                                     |
| GET/POST | `/api/family/seniors/:id/specialists`                    | famille          | Lister ou ajouter les spécialistes d'un senior             |
| PATCH/DELETE | `/api/family/seniors/:id/specialists/:specialistId`  | famille          | Modifier ou supprimer une fiche spécialiste                 |
| GET/PUT | `/api/family/seniors/:id/health-profile`               | famille          | Consulter ou modifier la fiche santé du senior              |
| POST    | `/api/family/seniors/:id/photos`                         | famille          | Ajouter une photo                                           |
| DELETE  | `/api/family/seniors/:id/photos`                         | famille          | Supprimer ses photos (1 à 100 identifiants dans `photoIds`) |
| GET     | `/api/photos/me`                                         | senior           | Consulter son album                                         |
| GET     | `/api/photos/:id/image`                                  | senior / famille | Lire une photo autorisée                                    |
| PUT     | `/api/photos/:id/like`                                   | senior           | Aimer une photo                                             |
| DELETE  | `/api/photos/:id/like`                                   | senior           | Retirer sa réaction                                         |
| POST    | `/api/voice-messages`                                    | senior           | Envoyer un message vocal                                    |
| GET     | `/api/family/seniors/:id/voice-messages`                 | famille          | Lister les 50 derniers messages vocaux                      |
| GET     | `/api/voice-messages/:id/audio`                          | senior / famille | Lire un message vocal autorisé                              |

### Mobile (`mobile/`)

```
app/                        Routes Expo Router : écrans et orchestration par rôle
├── _layout.tsx             Fournit la session et l'apparence (AuthProvider, AppearanceProvider)
├── index.tsx               Aiguillage : login / interface senior / interface famille
├── (auth)/                 login, register, mot de passe oublié, textes juridiques publics
├── (senior)/               Accueil, album photo, répertoire, profil et réglages
└── (family)/               Tableau de bord, alertes, archives, réglages et écrans par senior
src/
├── api/                    client.ts (fetch + token + erreurs), endpoints.ts (1 objet par domaine)
├── context/                AuthContext (session) et AppearanceContext (thème)
├── hooks/                  useRealtime (Socket.IO), useAsyncAction (loading/erreur)
├── components/ui/          Design system : Screen, AppText, Button, Card, Input, ErrorText
├── features/senior|family|profile/ Composants métier du suivi, de la famille et de la gestion du profil
├── features/settings/      Pages d'information et sections de navigation partagées des réglages
├── theme.ts                Couleurs, tailles, espacements (seule source de style)
└── config.ts · types.ts · utils/
assets/                      Icônes et splash (temporaires : à remplacer par le design définitif)
eas.json · app.json          Profils de build EAS et configuration Expo (identifiants, permissions)
scripts/                     Génération reproductible des visuels temporaires
```

Principes : les écrans assurent la navigation et l'orchestration des données; les composants métier réutilisables vivent dans `features/`, l'UI générique dans `components/ui/`, et les règles visuelles partagées dans `theme.ts`. Pour ajouter une fonctionnalité : un module Nest + un dossier `features/xxx` + une route dans `app/`.

Interface senior pensée pour l'accessibilité : texte 18 pt et plus, fort contraste, zones tactiles ≥ 56 pt, urgence par appui long pour éviter les fausses alertes, libellés d'accessibilité (lecteur d'écran).

---

## 3. Pistes d'amélioration (ordre suggéré)

1. **Notifications complémentaires** pour les urgences et les nouveaux messages vocaux. Les push distants nécessitent un _development build_ ou une version native, pas Expo Go sur Android.
2. **Rappel distant** : tâche planifiée qui prévient la famille si le senior n'a pas pointé avant l'heure choisie. Le rappel actuel est local à l'appareil du senior.
3. **Migrations TypeORM** à la place de `DB_SYNCHRONIZE=true` avant la mise en production.
4. Fuseau horaire par utilisateur, heure de rappel personnalisée.
5. SMS de secours.
6. Tests d'intégration/e2e et déploiement (Docker + PostgreSQL managé); le workflow CI qualité, les tests unitaires backend ciblés et le lint des trois applications sont déjà en place.

## 4. Sécurité : à faire avant la production

- Changer `JWT_SECRET` (secret fort, jamais `change-me`) et le mot de passe PostgreSQL (celui du développement a été partagé en clair). En production, l'API refuse de démarrer sans `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` ni secret fort.
- Définir `CORS_ORIGINS` avec les origines web exactes autorisées en production.
- Servir l'API en HTTPS; passer `TRUST_PROXY=1` uniquement derrière un reverse proxy de confiance (sinon le rate limiting se base sur une IP usurpable).
- Swagger (`/docs`) et les en-têtes de sécurité (helmet) sont gérés par l'API : docs coupées en production, CSP à configurer côté hébergeur pour la console (voir `admin/README.md`).
- Définir `VITE_API_URL` (https) au build de la console et `EXPO_PUBLIC_API_URL` (https) au build mobile; sans ces variables, les builds de production refusent de démarrer.
- Créer le premier compte admin par appel API direct (l'écran de création est masqué dans les builds de production).
