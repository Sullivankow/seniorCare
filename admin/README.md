# Izivey Admin

Interface d’administration web séparée de l’application mobile et du backend, construite avec React, TypeScript, Vite et Tailwind CSS. Elle propose un tableau de bord connecté, la consultation des utilisateurs, le traitement des tickets, les alertes et la santé du service.

## Démarrage

Prérequis : Node.js 20.19 ou plus récent.

```bash
cd admin
npm install
npm run dev
```

Vite affiche l’adresse locale à ouvrir. `npm run build` vérifie les types TypeScript puis produit le site dans `dist/`.

## Authentification administrateur

Copiez `.env.example` vers `.env.local`, puis définissez :

```dotenv
VITE_API_URL=http://localhost:3000/api
```

L’API exige aussi `ADMIN_REGISTRATION_KEY` dans sa configuration serveur pour autoriser la création de comptes. Générez une clé aléatoire longue, configurez-la uniquement sur le serveur, puis saisissez-la dans l’écran de création admin. Elle n’est jamais enregistrée dans le navigateur. Les comptes utilisent un mot de passe d’au moins 12 caractères. Appliquez d’abord `backend/sql/add-admin-role.sql` à la base existante. Si `DB_SYNCHRONIZE=false`, exécutez aussi `backend/sql/create-support-tickets.sql`, `backend/sql/add-user-active-status.sql` et `backend/sql/create-audit-events.sql`.

L’écran de création est masqué dans les builds de production : créez le premier compte par appel API direct, depuis une machine de confiance.

```bash
curl -X POST "$API_URL/admin/auth/register" \
  -H 'Content-Type: application/json' \
  -H "X-Admin-Registration-Key: $ADMIN_REGISTRATION_KEY" \
  -d '{"fullName":"Admin","email":"admin@example.com","password":"mot-de-passe-tres-long"}'
```

## Gestion des utilisateurs

La liste est paginée côté serveur (20 comptes par page) et peut être filtrée par nom, e-mail, téléphone, rôle et statut. La fiche admin affiche les coordonnées, le téléphone, le rôle, l'état du compte, les rattachements, la date de création, le dernier pointage et l'état des consentements. Les informations médicales ne sont pas exposées dans cette console.

Les modifications de nom, e-mail et téléphone sont persistées par l'API. Désactiver un compte bloque les connexions et invalide immédiatement ses JWT actifs; le réactiver permet une nouvelle connexion. Le changement de rôle ne peut pas attribuer ADMIN. Il est refusé si des données ou des rattachements seniors rendraient le dossier inaccessible. La suppression est définitive et nettoie les données du dossier senior ou les rattachements et médias propres au proche; une confirmation explicite est demandée dans l'interface.

## Traitement des demandes

Les tickets des seniors et des proches apparaissent sous **Support & bugs**. La console recharge cette liste toutes les 30 secondes et offre aussi une actualisation manuelle. Ouvrir un ticket permet de lire la conversation, répondre et choisir parmi les statuts **Ouvert**, **En cours**, **En attente de l'utilisateur** et **Résolu**. Une réponse de l'équipe est consultable dans l'espace **Aide et contact** du compte qui a créé le ticket.

L'API limite la création à 5 demandes par compte et par heure, ainsi que les réponses utilisateur à 20 par heure. Les tickets sont privés à leur auteur et aux administrateurs.

Les routes documentées dans Swagger (`/docs`) sont :

| Méthode | Route               | Contrat attendu                                           |
| ------- | ------------------- | --------------------------------------------------------- |
| `POST`  | `/admin/auth/register` | `{ fullName, email, password }` + en-tête `X-Admin-Registration-Key` → `{ accessToken, user }` |
| `POST`  | `/admin/auth/login` | `{ email, password }` → `{ accessToken, user }` |
| `POST`  | `/admin/auth/logout` | JWT admin requis → révocation de la session |
| `GET`   | `/admin/dashboard`  | `DashboardData` : utilisateurs, métriques, activité, alertes et audit |
| `GET`   | `/admin/audit?search=…&page=1&limit=100` | Journal filtrable par acteur, compte concerné, e-mail, identifiant ou action |
| `GET`   | `/admin/users?page=1&limit=20&search=…&role=SENIOR&status=ACTIVE` | Liste paginée; statuts `ACTIVE`, `DISABLED`, `NO_NEWS` |
| `GET`   | `/admin/users/:id` | Profil non médical et noms des comptes liés |
| `PUT`   | `/admin/users/:id` | `{ fullName, email, phone }` |
| `PATCH` | `/admin/users/:id/status` | `{ isActive }` : désactivation ou réactivation avec révocation des JWT |
| `PATCH` | `/admin/users/:id/role` | `{ role: "SENIOR" | "FAMILY" }` |
| `DELETE` | `/admin/users/:id` | Suppression définitive des données associées |
| `GET`   | `/admin/support/tickets?status=ALL` | Les 200 tickets les plus récemment mis à jour |
| `GET`   | `/admin/support/tickets/:id` | Conversation complète et auteur |
| `POST`  | `/admin/support/tickets/:id/replies` | `{ body }` : répondre à l'utilisateur |
| `PATCH` | `/admin/support/tickets/:id/status` | `{ status }` : `OPEN`, `IN_PROGRESS`, `WAITING_USER` ou `RESOLVED` |
| `GET`   | `/admin/health`     | Disponibilité, versions, métriques push, stockage et logs récents |

La page **Santé du service** mesure l’uptime du processus, la mémoire Node, le temps de réponse PostgreSQL et la taille de la base. Les compteurs de push sont ceux de l’instance en cours (acceptation par Expo, pas confirmation de réception sur le téléphone). `MOBILE_APP_VERSION` indique la version mobile de référence configurée au déploiement; l’API ne collecte pas encore la version installée appareil par appareil. Les logs affichés sont les 100 derniers avertissements et erreurs en mémoire, avec e-mails, numéros et jetons masqués; ils sont perdus au redémarrage. La taille des médias repose sur les métadonnées connues en base; pour S3, l’occupation réelle du bucket doit être mesurée auprès du fournisseur.

Le JWT est conservé dans `sessionStorage` pour survivre aux rechargements de la page dans l'onglet courant. Il est supprimé à la fermeture de l'onglet, à la déconnexion, ou lorsqu'il expire; sa durée de validité est contrôlée par l'API (`ADMIN_JWT_EXPIRES_IN`, 30 minutes par défaut, exigée et plafonnée à 8 h en production — les comptes membres gardent `JWT_EXPIRES_IN`, 7 jours). Le mot de passe n'est jamais conservé. Le jeton est envoyé comme `Authorization: Bearer …`; chaque jeton correspond à une session suivie côté API (écran Réglages → Sessions actives) : la déconnexion révoque cette session précise, « Tout déconnecter » révoque toutes les sessions du compte via la version de session. Les tentatives d’inscription et de connexion sont limitées par IP.

## Déploiement

Le build de production exige `VITE_API_URL` (https vers l’API) : sans cette variable, la console refuse de démarrer au lieu d’appeler `localhost`. Servez `dist/` derrière HTTPS avec les en-têtes suivants (exemple nginx) :

```nginx
add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' $API_ORIGIN;";
add_header X-Frame-Options "DENY";
add_header Referrer-Policy "strict-origin-when-cross-origin";
add_header X-Content-Type-Options "nosniff";
```

Remplacez `$API_ORIGIN` par l’origine exacte de l’API. Les polices (DM Sans, Manrope) sont auto-hébergées dans `public/fonts` : aucun appel tiers au chargement.

## Structure

```text
admin/
├── src/
│   ├── components/   Navigation et éléments d’interface partagés
│   ├── pages/        Écrans par domaine fonctionnel
│   ├── services/     Client API administrateur et tickets
│   ├── App.tsx       État racine et orchestration des écrans
│   └── types.ts      Contrats TypeScript front
├── .env.example
└── README.md
```
