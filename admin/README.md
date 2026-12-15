# SeniorCare Admin

Interface d’administration web séparée de l’application mobile et du backend, construite avec React, TypeScript, Vite et Tailwind CSS. Elle reprend les principaux parcours de la maquette : tableau de bord, utilisateurs, support, alertes, santé du service, journal d’audit et réglages.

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

L’API exige aussi `ADMIN_REGISTRATION_KEY` dans sa configuration serveur pour autoriser la création de comptes. Générez une clé aléatoire longue, configurez-la uniquement sur le serveur, puis saisissez-la dans l’écran de création admin. Elle n’est jamais enregistrée dans le navigateur. Les comptes utilisent un mot de passe d’au moins 12 caractères. Appliquez d’abord `backend/sql/add-admin-role.sql` à la base existante.

Les routes documentées dans Swagger (`/docs`) sont :

| Méthode | Route               | Contrat attendu                                           |
| ------- | ------------------- | --------------------------------------------------------- |
| `POST`  | `/admin/auth/register` | `{ fullName, email, password }` + en-tête `X-Admin-Registration-Key` → `{ accessToken, user }` |
| `POST`  | `/admin/auth/login` | `{ email, password }` → `{ accessToken, user }` |
| `POST`  | `/admin/auth/logout` | JWT admin requis → révocation de la session |
| `GET`   | `/admin/dashboard`  | `DashboardData` : utilisateurs, tickets, alertes et audit |
| `GET`   | `/admin/health`     | État du backend, de la base et des notifications push     |

Le jeton est gardé uniquement en mémoire et envoyé comme `Authorization: Bearer …`; la déconnexion incrémente la version de session et invalide ce jeton côté serveur. Les tentatives d’inscription et de connexion sont limitées par IP. La console utilise l’API pour l’authentification et les données de synthèse.

## Structure

```text
admin/
├── src/
│   ├── components/   Navigation et éléments d’interface partagés
│   ├── data/         Jeu de données fictif de démonstration
│   ├── pages/        Écrans par domaine fonctionnel
│   ├── services/     Client API et sélection du mode démo/API
│   ├── App.tsx       État racine et orchestration des écrans
│   └── types.ts      Contrats TypeScript front
├── .env.example
└── README.md
```
