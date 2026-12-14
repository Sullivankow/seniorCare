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

## Mode démonstration

Le mode démo est actif par défaut. Cliquez sur **Entrer dans la démo** pour accéder à l’interface. Les comptes, tickets, alertes, métriques et événements d’audit sont fictifs et conservés uniquement en mémoire pendant la session. Les actions sensibles ne déclenchent aucune requête.

## Préparer le raccordement API

Copiez `.env.example` vers `.env.local`, puis définissez :

```dotenv
VITE_ADMIN_API_MODE=api
VITE_API_URL=http://localhost:3000/api
```

Dans ce mode, l’interface attend les routes suivantes, qui ne sont **pas encore implémentées** dans le backend :

| Méthode | Route               | Contrat attendu                                           |
| ------- | ------------------- | --------------------------------------------------------- |
| `POST`  | `/admin/auth/login` | `{ email, password }` → `{ accessToken }`                 |
| `GET`   | `/admin/dashboard`  | `DashboardData` : utilisateurs, tickets, alertes et audit |
| `GET`   | `/admin/health`     | État du backend, de la base et des notifications push     |

Le jeton est gardé en mémoire dans le client API et envoyé comme `Authorization: Bearer …`. Les types de données de l’interface sont définis dans `src/types.ts`; les appels HTTP sont centralisés dans `src/services/admin-api.ts` pour faciliter leur adaptation au contrat NestJS définitif. Le backend devra mettre en place ses propres rôles et autorisations admin, contrôles d’accès, journalisation et validation : masquer une action côté interface ne constitue pas une protection.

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
