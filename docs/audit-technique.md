# Audit technique Izivey

Revue statique du backend NestJS, de la console React/Vite et de l’application Expo. L’objectif est de donner une feuille de route concrète avant une refonte plus large; les constats ci-dessous ne remplacent pas une revue de déploiement, une analyse dynamique ou un audit de sécurité externe.

## État général

Le projet est organisé en trois applications et possède déjà plusieurs bonnes bases : séparation par domaines NestJS, DTO validés à l’entrée, contrôle des rôles, révocation de sessions, requêtes SQL paramétrées, stockage média privé, client API mobile centralisé et journal d’audit. Les projets backend et mobile passent actuellement ESLint et TypeScript; l’admin et le backend passent leur build de production. ESLint n’est pas installé dans `admin/node_modules`, donc le lint admin n’a pas pu être exécuté.

## Priorités

### P1 — Réglages annoncés mais non appliqués

Les options `notificationsEnabled`, `securityAlertsEnabled` et `maintenanceMode` sont enregistrées, mais aucun service métier ne les lit. Elles ne désactivent donc pas les notifications ni l’accès à l’application; `maintenanceMessage` n’est affiché nulle part. `appVersion` est également une valeur de console et ne remplace pas la version fournie par la configuration mobile. Il faut soit connecter chaque option au comportement qu’elle décrit, soit les présenter explicitement comme des informations de pilotage sans effet opérationnel.

### P1 — Schéma SQL géré par scripts manuels

Le dépôt contient de nombreuses migrations SQL, tandis que TypeORM `synchronize` peut modifier le schéma automatiquement. En production, garder `DB_SYNCHRONIZE=false` et appliquer les scripts SQL dans un ordre documenté. À moyen terme, remplacer le catalogue de scripts ponctuels par des migrations TypeORM versionnées, exécutées une seule fois et vérifiées en déploiement. Le nouveau service des réglages prépare sa table au démarrage pour tolérer les installations existantes; son compte DB doit donc avoir le droit de créer cette table si le script SQL n’a pas été exécuté.

### P1 — Durée JWT partagée entre les rôles

`JWT_EXPIRES_IN` vaut `7d` par défaut et la même configuration sert aux membres et aux administrateurs. Les sessions admin devraient avoir une durée et une révocation adaptées à leur niveau d’accès, avec une valeur de production explicite. Garder la validation de `sessionVersion` à chaque requête lors de cette séparation.

Suivi : ✅ traité — les jetons admin ont leur durée (`ADMIN_JWT_EXPIRES_IN`, 30 min par défaut, exigée explicitement et plafonnée à 8 h en production avec échec au démarrage) et leurs sessions sont persistées (`admin_sessions`, `jti`) : logout ciblé, révocation unitaire, « tout déconnecter », liste des sessions dans Réglages, traçabilité IP/navigateur et audit (`LOGOUT`, `LOGOUT_ALL`, `SESSION_REVOKED`). La validation `sessionVersion` est conservée à chaque requête HTTP et connexion Socket.IO, et les jetons admin sans `jti` (émis avant le déploiement) sont rejetés. Membres inchangés (`7d`, révocation globale). Couvert par `session-duration.spec.ts`, `admin-sessions.service.spec.ts`, `auth.service.spec.ts`, `jwt.strategy.spec.ts` et `admin-api.test.ts`.

### P1 — Validation du contenu réel des fichiers ✅ traité

Les contrôleurs photo, audio et ordonnance filtrent les types MIME annoncés par le client et imposent des limites de taille. Le MIME est falsifiable. Ajouter une vérification des signatures de fichiers (et un contrôle PDF adapté) avant le stockage, puis tester le refus de fichiers mal formés. Conserver les limites actuelles et les fichiers temporaires hors du répertoire public.

Suivi : implémenté dans `backend/src/common/upload/` — détection des signatures (JPEG, PNG, WebP, PDF avec version, MP4/M4A, WebM, AAC), rapprochement contenu/MIME annoncé, lecture limitée aux 16 premiers octets, options Multer et nettoyage temporaire mutualisés sur les 4 endpoints (photos, photo de profil, vocaux, ordonnances). Couvert par `file-signatures.spec.ts` et `validate-uploaded-file.spec.ts` (27 tests).

### P2 — Services métier trop chargés

`UsersService` couvre les profils, les opérations admin, l’effacement en cascade, les sessions, les photos, les invitations et les interactions temps réel. Scinder progressivement les cas d’usage (profil, administration des comptes, suppression et invitations), en gardant les transactions dans un seul service propriétaire et en injectant les services de domaine au lieu de multiplier les dépendances croisées.

`AdminController` assemble encore plusieurs requêtes analytiques et transforme leurs résultats. Déplacer la liste des utilisateurs et le tableau de bord vers des services/repositories admin dédiés. Cela isolera SQL, règles de filtrage et mapping JSON, et permettra des tests unitaires ciblés.

### P2 — Transactions et effets externes

La suppression de compte utilise correctement une transaction pour les données relationnelles, puis supprime les objets média après commit. Un arrêt après commit et avant le nettoyage peut laisser des fichiers orphelins. Pour les déploiements où ce coût compte, écrire les clés à supprimer dans une table d’outbox transactionnelle et laisser un worker réessayer les suppressions.

### P2 — Types backend moins stricts que le reste

Le backend désactive `noImplicitAny` et ne partage pas les réglages stricts présents côté admin/mobile. Activer les options strictes par étapes, domaine par domaine, en commençant par les retours `DataSource.query` qui sont aujourd’hui souvent typés implicitement. Garder les casts confinés à la frontière SQL et documenter la forme des lignes.

### P2 — Vérification d’upload, limites d’API et proxy

Les uploads ont des plafonds par type, mais aucune stratégie visible de quota par compte sur le volume total stocké. Ajouter métriques/quota selon les besoins d’exploitation. Si l’API est derrière un reverse proxy, configurer explicitement la confiance proxy pour une IP client fiable avant d’utiliser l’adresse IP dans les limites de débit; ne pas accepter aveuglément `X-Forwarded-For`.

Suivi (quota) : ✅ traité — quota par espace senior (`SENIOR_STORAGE_QUOTA_BYTES`, 1 Gio par défaut, validé au démarrage), usage recalculé depuis les métadonnées (photos + vocaux + ordonnances), contrôle avant toute écriture stockage dans les 3 services d'upload, refus en 413 `STORAGE_QUOTA_EXCEEDED` avec message français et code machine (même convention que `PLAN_LIMIT_REACHED`, déjà lue par le client mobile). Espaces existants au-delà du quota : lecture et suppression conservées, seuls les nouveaux uploads sont bloqués. Photos de profil exclues (bornées par construction : une par compte, plafond par fichier). Métriques d'exploitation : `storageUsedBytes`/`storageQuotaBytes` dans la liste et la fiche compte de la console. Couvert par `storage-quota.config.spec.ts`, `storage-quota.service.spec.ts`, `voice-messages.service.spec.ts`, `photos.service.spec.ts`, `prescriptions.service.spec.ts`, `admin.controller.spec.ts` et `format.test.ts`.

### P3 — Configuration et outillage

Centraliser la validation des variables d’environnement au démarrage (URL, port, secrets, stockage, CORS) afin d’échouer tôt avec un message clair. Le `JWT_SECRET` est déjà requis; appliquer la même pratique aux paramètres qui doivent être fournis en production.

Les scripts et dépendances sont gérés séparément pour les trois applications, sans commandes racine communes. Ajouter des scripts racine de type `lint`, `typecheck` et `build` qui délèguent aux applications, puis faire installer les dépendances admin dans l’environnement de CI pour que son lint soit réellement exécuté.

## Refactorings réalisés pendant cette revue

- Les réglages admin ont été extraits de `AdminController` vers `AdminSettingsService` et `UpdateAdminSettingsDto`. Le service prépare la table une fois au démarrage, lit et enregistre la configuration; le contrôleur conserve l’autorisation et la trace d’audit.
- Le client API mobile sérialise maintenant tout corps fourni, y compris les valeurs JSON falsy (`false`, `0`, `null`).
- Les commentaires ont été ajoutés aux frontières qui expliquent un comportement non évident : compatibilité de schéma, payload HTTP et périmètre de l’audit.

## Suite recommandée

1. Décider du comportement réel attendu pour notifications et maintenance, puis relier les options à leurs services et à l’interface mobile.
2. Introduire les migrations de schéma versionnées et rendre explicite le contrôle de synchronisation selon l’environnement.
3. Séparer la gestion des comptes et le reporting admin de `UsersService` et `AdminController`.
4. Ajouter les vérifications de signature de fichiers, des tests sur les erreurs d’accès aux médias et une limite de session admin dédiée.
5. Activer le mode strict TypeScript backend progressivement et rétablir lint admin en CI.
