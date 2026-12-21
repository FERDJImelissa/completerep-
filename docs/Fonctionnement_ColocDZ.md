# Fonctionnement de ColocDZ

Ce document explique simplement et concrètement comment fonctionne l'application **ColocDZ**, depuis l'inscription d'un utilisateur jusqu'à la gestion des groupes, des dépenses, des soldes et des remboursements, en s'appuyant uniquement sur le code réel du projet.

---

## 1. Présentation de ColocDZ

**ColocDZ** est une application web de gestion des dépenses partagées en colocation (ou entre amis, en voyage, en études).

Son objectif est de répondre à un problème simple du quotidien : quand plusieurs personnes vivent ensemble et paient des courses, un loyer ou des factures à tour de rôle, il devient vite difficile de savoir **qui a payé quoi**, **qui doit de l'argent à qui** et **combien il faut rembourser**.

Avec ColocDZ, les membres peuvent :
- Créer un groupe et inviter leurs colocataires avec un code simple (`COLOC-XXXXXX`).
- Enregistrer chaque dépense en **DZD**, **EUR** ou **USD**, avec un ou plusieurs payeurs et une répartition égale ou personnalisée.
- Consulter automatiquement les soldes de chacun et la liste simplifiée des remboursements à effectuer.
- Déclarer un remboursement (total ou partiel) et le faire confirmer ou refuser par le destinataire.
- Suivre tout ce qui se passe grâce à un tableau de bord, un journal d'activité et des notifications.

---

## 2. Fonctionnement général

ColocDZ est composé de trois grandes parties qui travaillent ensemble :

1. **Le Frontend (React + Vite)** dans `frontend/` : c'est ce que l'utilisateur voit dans son navigateur (pages, boutons, formulaires, modales).
2. **Le Backend (Laravel 13)** dans `backend/` : c'est le serveur qui reçoit les demandes du frontend, vérifie les permissions et les règles métier, fait les calculs financiers et parle à la base de données.
3. **La Base de données (MySQL 8.4 — `coloc_dz`, moteur InnoDB)** : c'est l'endroit où toutes les informations sont enregistrées de façon durable et sécurisée.

### Comment ils communiquent

1. L'utilisateur clique sur un bouton ou envoie un formulaire dans React (par exemple sur `http://localhost:5173`).
2. Le service frontend concerné (`authService.js`, `groupsService.js`, `financeService.js`, etc.) envoie une requête HTTP (`GET`, `POST`, `PUT`, `DELETE`) vers l'API Laravel (`/api/...`) avec `credentials: "include"` pour transmettre la session et le jeton CSRF (`X-XSRF-TOKEN`).
3. Laravel vérifie que l'utilisateur est connecté grâce à **Laravel Sanctum** (`auth:sanctum`), valide les données avec une `FormRequest`, puis appelle un **Contrôleur** et souvent un **Service** métier.
4. Le Service ou le Modèle Eloquent lit ou écrit dans **MySQL** (dans une transaction `DB::transaction()` lorsque plusieurs tables sont modifiées).
5. Laravel renvoie une réponse **JSON** (ou un fichier justificatif).
6. React met à jour l'interface à partir de cette réponse JSON.

---

## 3. Fonctionnement de chaque fonctionnalité

### 3.1 Inscription (`Register.jsx` → `AuthController::register`)

- **Ce que fait l'utilisateur** : Il remplit le formulaire d'inscription sur `/register` avec son prénom, nom, email, mot de passe et confirmation.
- **Ce qui se passe derrière l'interface** : `authService.js` récupère d'abord le cookie CSRF (`/sanctum/csrf-cookie`), puis envoie `POST /api/register`.
- **Comment les données sont traitées** : `RegisterRequest` vérifie que l'email est unique, que le mot de passe respecte les règles de sécurité et le hache avant enregistrement. `AuthController` construit `name` à partir de `first_name` + `last_name` et connecte immédiatement l'utilisateur dans la session.
- **Où les données sont enregistrées** : Table `users` (et `sessions` pour la session active).
- **Résultat pour l'utilisateur** : Son compte est créé, il est automatiquement connecté et redirigé vers `/dashboard`.

### 3.2 Connexion, session et mot de passe oublié (`Login.jsx`, `ForgotPassword.jsx`, `ResetPassword.jsx`)

- **Ce que fait l'utilisateur** : Il saisit son email et son mot de passe sur `/login` (ou demande un lien de réinitialisation sur `/forgot-password`).
- **Ce qui se passe derrière l'interface** : `authService.js` appelle `POST /api/login` (ou `POST /api/logout`, `POST /api/forgot-password`, `POST /api/reset-password`). Lors du chargement de l'application, `AuthContext.jsx` appelle `GET /api/user` pour savoir si l'utilisateur est déjà connecté.
- **Comment les données sont traitées** : `AuthController` vérifie les identifiants. Si la connexion réussit, Laravel régénère la session (`HttpOnly` cookie sécurisé par Sanctum). Pour le mot de passe oublié, un jeton est généré dans `password_reset_tokens`.
- **Où les données sont enregistrées** : Tables `users`, `sessions`, `password_reset_tokens`.
- **Résultat pour l'utilisateur** : Il reste connecté même après actualisation de la page, et les routes privées (`ProtectedRoute.jsx`) lui deviennent accessibles.

### 3.3 Tableau de bord (`Dashboard.jsx` → `DashboardController::index`)

- **Ce que fait l'utilisateur** : Il ouvre `/dashboard` pour avoir une vue globale de sa situation financière.
- **Ce qui se passe derrière l'interface** : `dashboardService.js` appelle `GET /api/dashboard`.
- **Comment les données sont traitées** : `DashboardController` récupère tous les groupes de l'utilisateur et utilise `GroupBalanceService` (avec `BCMath`) pour calculer :
  - le total des dépenses du mois en DZD,
  - le total payé par l'utilisateur,
  - ce qu'on lui doit et ce qu'il doit,
  - l'évolution des 6 derniers mois,
  - la répartition par catégorie,
  - les remboursements en attente qui demandent sa confirmation,
  - les activités récentes.
- **Où les données sont enregistrées** : Lecture seule à partir de `groups`, `group_members`, `expenses`, `expense_payers`, `expense_shares`, `settlements` et `activity_logs`.
- **Résultat pour l'utilisateur** : Il voit immédiatement ses vrais chiffres, graphiques et actions à traiter, sans aucune donnée fictive.

### 3.4 Groupes (`Groups.jsx`, `CreateGroupModal.jsx`, `GroupDetails.jsx` → `GroupController`)

- **Ce que fait l'utilisateur** : Il consulte ses groupes sur `/groups`, crée un nouveau groupe (nom, description, catégorie `Colocation`/`Voyage`/`Études`/`Autre`, devise `DZD`/`EUR`/`USD`, dates) ou clique sur un groupe pour ouvrir `/groups/:id`.
- **Ce qui se passe derrière l'interface** : `GroupsContext.jsx` et `groupsService.js` appellent `GET /api/groups`, `POST /api/groups`, `GET /api/groups/{group}`, `PUT /api/groups/{group}`, `DELETE /api/groups/{group}`.
- **Comment les données sont traitées** : Lors de la création (`GroupController::store`), une transaction SQL crée le groupe, ajoute le créateur avec le rôle `admin`, génère un code d'invitation unique `COLOC-XXXXXX` valable 7 jours et enregistre l'événement dans `activity_logs`. La suppression d'un groupe est bloquée si des soldes ne sont pas à zéro ou s'il reste des remboursements `pending`.
- **Où les données sont enregistrées** : Tables `groups`, `group_members`, `group_invitations`, `activity_logs`.
- **Résultat pour l'utilisateur** : Une fenêtre confirme la création avec le code d'invitation à copier, et le groupe apparaît dans sa liste avec son solde réel en DZD.

### 3.5 Invitations (`Groups.jsx`, `GroupDetails.jsx` → `GroupInvitationController::joinByCode`)

- **Ce que fait l'utilisateur** : Un membre copie le code `COLOC-XXXXXX` depuis les détails du groupe et le partage ; un ami saisit ce code dans « Rejoindre un groupe » sur `/groups`.
- **Ce qui se passe derrière l'interface** : `groupsService.js` envoie `POST /api/invitations/join` avec le code.
- **Comment les données sont traitées** : `GroupInvitationController` normalise le code en majuscules, vérifie qu'il existe, qu'il n'est pas expiré (`expires_at`), que son statut est valide (`pending` ou `accepted`, permettant à plusieurs colocataires de rejoindre le même groupe avec le code actif) et que l'utilisateur n'est pas déjà membre. Il l'ajoute ensuite comme `member`, écrit dans `activity_logs` et envoie une notification aux autres membres.
- **Où les données sont enregistrées** : Tables `group_invitations`, `group_members`, `activity_logs`, `notifications`.
- **Résultat pour l'utilisateur** : Le nouvel arrivant est redirigé vers `/groups/:id` et apparaît immédiatement dans la liste des membres.

### 3.6 Membres et rôles (`GroupDetails.jsx` → `GroupController`)

- **Ce que fait l'utilisateur** : Dans l'onglet « Membres » d'un groupe, l'administrateur peut transférer son rôle (`POST /api/groups/{group}/transfer-admin`) ou retirer un membre (`DELETE /api/groups/{group}/members/{user}`). Tout membre peut quitter le groupe (`POST /api/groups/{group}/leave`).
- **Ce qui se passe derrière l'interface** : `GroupPolicy` et `GroupController` vérifient les autorisations avant toute action.
- **Comment les données sont traitées** :
  - Un membre ne peut quitter (ou être retiré) que si son solde net est `0.00` DZD et s'il n'a aucun remboursement `pending`.
  - Un administrateur doit transférer son rôle à un autre membre avant de quitter, **sauf** s'il est le seul membre restant dans le groupe.
- **Où les données sont enregistrées** : Tables `group_members` et `activity_logs`.
- **Résultat pour l'utilisateur** : Les rôles et la liste des membres restent toujours cohérents (aucun groupe actif ne peut se retrouver sans administrateur).

### 3.7 Dépenses et justificatifs (`ExpensesTab.jsx` → `ExpenseController` & `ExpenseService`)

- **Ce que fait l'utilisateur** : Dans l'onglet « Dépenses » de `/groups/:id`, il filtre/recherche les dépenses, ajoute ou modifie une dépense (titre, montant, devise, catégorie, date, payeurs, participants, répartition, justificatif PDF/image jusqu'à 5 Mo) ou consulte/supprime une dépense existante.
- **Ce qui se passe derrière l'interface** : `financeService.js` appelle `GET/POST /api/groups/{group}/expenses`, `GET/PUT/DELETE /api/groups/{group}/expenses/{expense}`, et `GET /api/exchange-rates` pour obtenir automatiquement le taux EUR/USD → DZD. L'envoi avec fichier utilise `FormData`.
- **Comment les données sont traitées** : Voir la **Section 4** en détail. Seuls le créateur de la dépense, un payeur impliqué ou l'administrateur du groupe peuvent la modifier ou la supprimer (`ExpensePolicy`). Les justificatifs sont stockés en privé (`storage/app/private` via le disque `local`) et accessibles uniquement aux membres via `GET /api/groups/{group}/expenses/{expense}/receipt`.
- **Où les données sont enregistrées** : Tables `expenses`, `expense_payers`, `expense_shares`, `activity_logs`, `notifications`, et fichiers sur le disque local.
- **Résultat pour l'utilisateur** : La dépense apparaît dans la liste paginée, les soldes du groupe sont recalculés et les autres membres sont notifiés.

### 3.8 Répartition et Soldes (`BalancesTab.jsx` → `GroupBalanceController` & `GroupBalanceService`)

- **Ce que fait l'utilisateur** : Il ouvre l'onglet « Soldes » pour voir le total des dettes en cours, ce qu'on lui doit, ce qu'il doit, le détail par membre (total payé, part due, solde net) et les remboursements suggérés.
- **Ce qui se passe derrière l'interface** : `financeService.js` appelle `GET /api/groups/{group}/balances`.
- **Comment les données sont traitées** : `GroupBalanceService` calcule en `BCMath` (précision à 2 décimales, sans jamais utiliser de `float`) :
  `solde net = (total payé en DZD - total des parts en DZD) + (remboursements confirmés envoyés - remboursements confirmés reçus)`.
  Il applique ensuite un algorithme de simplification qui associe le plus grand débiteur au plus grand créancier pour réduire au minimum le nombre de virements nécessaires.
- **Où les données sont enregistrées** : Calculé dynamiquement en DZD à partir de `expenses`, `expense_payers`, `expense_shares` et `settlements` (statut `completed`).
- **Résultat pour l'utilisateur** : Chacun voit clairement en DZD qui doit payer qui, et peut cliquer directement sur « Déclarer ce remboursement ».

### 3.9 Remboursements (`SettlementsTab.jsx` → `SettlementController` & `SettlementService`)

- **Ce que fait l'utilisateur** : Dans l'onglet « Remboursements », il déclare avoir remboursé un colocataire (total ou partiel, en espèces, virement ou CCP, avec note facultative). Le destinataire clique ensuite sur « Confirmer la réception » ou « Refuser ».
- **Ce qui se passe derrière l'interface** : `financeService.js` appelle `POST /api/groups/{group}/settlements`, `POST .../confirm` et `POST .../refuse`.
- **Comment les données sont traitées** : Voir la **Section 5** en détail.
- **Où les données sont enregistrées** : Tables `settlements`, `activity_logs`, `notifications`.
- **Résultat pour l'utilisateur** : Une fois confirmé (`completed`), le remboursement met à jour les soldes du groupe ; s'il est refusé (`refused`), la dette reste inchangée.

### 3.10 Notifications (`Notifications.jsx` & cloche du header → `NotificationController`)

- **Ce que fait l'utilisateur** : Il voit le badge du nombre de notifications non lues dans le header et la sidebar, ouvre `/notifications`, filtre (Toutes / Non lues), clique sur une notification pour ouvrir le groupe concerné ou clique sur « Tout marquer comme lu ».
- **Ce qui se passe derrière l'interface** : `notificationsService.js` appelle `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/{id}/read` et `POST /api/notifications/read-all`.
- **Comment les données sont traitées** : Laravel génère des notifications (`ColocNotification`) lors de 6 événements : ajout d'un membre, création/modification d'une dépense, déclaration/confirmation/refus d'un remboursement. Elles ne sont envoyées qu'aux membres qui ont `in_app_notifications_enabled = true`.
- **Où les données sont enregistrées** : Table `notifications` (table standard Laravel Notifications avec `notifiable_id`, `data` JSON, `read_at`).
- **Résultat pour l'utilisateur** : Chaque utilisateur ne voit que ses propres notifications et son compteur se met à jour dès la lecture.

### 3.11 Activités (`Activities.jsx` & `ActivityTab.jsx` → `ActivityLogController`)

- **Ce que fait l'utilisateur** : Il consulte soit l'historique d'un groupe (onglet « Historique » dans `/groups/:id`), soit l'historique global de tous ses groupes sur `/activities`, avec filtres (Tout, Dépenses, Remboursements, Membres).
- **Ce qui se passe derrière l'interface** : `GET /api/groups/{group}/activity` pour un groupe, ou `GET /api/activities` pour tous les groupes de l'utilisateur.
- **Comment les données sont traitées** : `ActivityLogController` filtre par catégorie (`expense.*`, `settlement.*`, `member.*`/`group.*`), trie du plus récent au plus ancien et pagine les résultats, en garantissant qu'un utilisateur ne voit jamais l'activité d'un groupe auquel il n'appartient pas.
- **Où les données sont enregistrées** : Table `activity_logs` (alimentée par `ActivityLogService`).
- **Résultat pour l'utilisateur** : Une trace chronologique complète de toutes les actions importantes.

### 3.12 Profil (`Profile.jsx` → `ProfileController`)

- **Ce que fait l'utilisateur** : Sur `/profile`, il consulte ses informations, modifie son prénom, nom ou email, ou change son mot de passe.
- **Ce qui se passe derrière l'interface** : `profileService.js` appelle `GET /api/profile`, `PUT /api/profile` et `POST /api/profile/change-password`.
- **Comment les données sont traitées** : `UpdateProfileRequest` vérifie que l'email reste unique (sauf pour l'utilisateur lui-même). `ChangePasswordRequest` vérifie obligatoirement le mot de passe actuel avant d'enregistrer le nouveau et met à jour `password_changed_at`.
- **Où les données sont enregistrées** : Table `users`.
- **Résultat pour l'utilisateur** : `AuthContext` est actualisé et le nom/les initiales se mettent à jour immédiatement dans la sidebar et le header.

### 3.13 Paramètres (`Settings.jsx` → `SettingsController`)

- **Ce que fait l'utilisateur** : Sur `/settings`, il modifie son nom/email, choisit sa langue (`fr`) et sa devise par défaut (`DZD`, `EUR`, `USD`), active ou désactive les notifications, se déconnecte ou demande la suppression de son compte.
- **Ce qui se passe derrière l'interface** : `settingsService.js` appelle `GET /api/settings`, `PUT /api/settings/preferences` et `DELETE /api/settings/account`.
- **Comment les données sont traitées** :
  - `default_currency` sert à présélectionner la devise lors de la création d'une nouvelle dépense (sans modifier les anciennes dépenses).
  - Pour supprimer son compte, `SettingsController::destroyAccount` demande le mot de passe actuel et vérifie dans une transaction que l'utilisateur n'a aucun solde non nul, aucun remboursement `pending`, aucun rôle `admin` exclusif dans un groupe à plusieurs membres, et **aucun historique financier** (`expense_payers`, `expense_shares`, `settlements`) dans un groupe partagé (même s'il l'a déjà quitté). Si tout est libre, il supprime ses appartenances, ses groupes solo éventuels, ses notifications/jetons et son compte.
- **Où les données sont enregistrées** : Table `users` (colonnes `locale`, `default_currency`, `email_notifications_enabled`, `in_app_notifications_enabled`).
- **Résultat pour l'utilisateur** : Ses préférences persistent après reconnexion, et les données financières des autres membres sont protégées contre toute suppression.

---

## 4. Fonctionnement des dépenses

La gestion d'une dépense est assurée par `ExpenseService.php` et `MoneyMath.php`.

### Étape 1 : Devise et taux de change
- Si la devise choisie est **DZD**, le taux est fixe (`1.000000`).
- Si la devise est **EUR** ou **USD**, le frontend interroge `GET /api/exchange-rates?currency=EUR`. `ExchangeRateService` interroge l'API externe (`open.er-api.com`), met le taux en cache (6 heures, et cache de secours 7 jours en cas de panne réseau), sans jamais inventer de taux fictif. L'utilisateur peut aussi ajuster le taux manuellement si besoin.
- Le montant total en DZD (`amount_dzd`) et le taux (`exchange_rate`) sont **figés** sur la dépense : les futures variations de taux ne modifient jamais les anciennes dépenses.

### Étape 2 : Payeurs et validation exacte
- L'utilisateur sélectionne un ou plusieurs payeurs parmi les membres du groupe et indique combien chacun a payé.
- `ExpenseService` vérifie avec `BCMath` que la somme des montants payés est **strictement égale** au montant total de la dépense (`MoneyMath::normalize` + `bccomp`).

### Étape 3 : Répartition (égale ou personnalisée)
- **Répartition égale (`equal`)** : Le montant est divisé par le nombre de participants avec `BCMath`. S'il reste quelques centimes (par exemple `1000.00 ÷ 3 = 333.33` avec `0.01` de reste), `MoneyMath::splitEqually` distribue `0.01` aux premiers participants dans l'ordre (`333.34`, `333.33`, `333.33`) pour que la somme des parts corresponde **exactement** au montant total.
- **Répartition personnalisée (`custom`)** : L'utilisateur saisit la part de chaque participant, et le backend vérifie que la somme des parts est exactement égale au montant total.

### Étape 4 : Enregistrement en base
Dans une transaction SQL (`DB::transaction`) avec verrouillage du groupe (`lockForUpdate()`), Laravel enregistre :
1. La dépense principale dans `expenses`.
2. Chaque payeur dans `expense_payers` (`amount_paid` et `amount_paid_dzd`).
3. Chaque participant dans `expense_shares` (`share_amount` et `share_amount_dzd`).
4. L'événement dans `activity_logs` et les notifications dans `notifications`.

---

## 5. Fonctionnement des remboursements

La gestion des remboursements est assurée par `SettlementService.php` et `GroupBalanceService.php`.

### 1. Calcul des dettes
`GroupBalanceService` calcule pour chaque membre :
- Total payé (`SUM(expense_payers.amount_paid_dzd)`)
- Total dû (`SUM(expense_shares.share_amount_dzd)`)
- Remboursements confirmés envoyés et reçus (`status = 'completed'`)
- **Solde net** : positif = on lui doit de l'argent ; négatif = il doit de l'argent. La somme de tous les soldes du groupe vaut toujours `0.00`.

### 2. Déclaration d'un remboursement (`pending`)
- Un membre qui doit de l'argent choisit le destinataire, le montant (total ou partiel), la devise et le mode de paiement (`cash`, `bank_transfer`, `ccp`).
- `SettlementService::declare` verrouille les remboursements `pending` du groupe (`lockForUpdate()`), calcule la dette maximale encore remboursable (`getMaxDeclarableSettlementDzd`) en tenant compte des remboursements déjà `pending` (pour empêcher de déclarer deux fois la même dette), et bloque toute tentative dépassant la dette restante.
- Le remboursement est créé avec le statut **`pending`**. À ce stade, les soldes ne changent pas encore.

### 3. Confirmation ou refus par le destinataire
- **Confirmation (`POST .../confirm`)** : Seul le destinataire (`to_user_id`) peut confirmer. Le statut passe à **`completed`**, `responded_at` est enregistré et le solde net des deux membres est immédiatement mis à jour.
- **Refus (`POST .../refuse`)** : Seul le destinataire peut refuser. Le statut passe à **`refused`** et les soldes restent inchangés.

---

## 6. Base de données

La base de données MySQL `coloc_dz` contient **20 tables** toutes configurées avec le moteur **InnoDB** et reliées par **17 clés étrangères** réelles. Le schéma complet est également disponible séparément dans [Base_De_Donnees_ColocDZ.mmd](file:///c:/Dev/completerep-/docs/Base_De_Donnees_ColocDZ.mmd).

### 6.1 Rôle des 20 tables

#### A. Tables métier et financières (9 tables)
| Table | Rôle simple |
|---|---|
| `users` | Stocke les comptes utilisateurs (prénom, nom, email unique, mot de passe haché), leurs préférences (`locale`, `default_currency`) et leurs choix de notifications. |
| `groups` | Stocke les groupes de colocation (nom, description, catégorie `Colocation`/`Voyage`/`Études`/`Autre`, devise principale, dates de début/fin). |
| `group_members` | Table pivot d'appartenance d'un utilisateur à un groupe, avec son rôle (`admin` ou `member`) et sa date d'arrivée (`joined_at`). |
| `group_invitations` | Stocke les codes d'invitation (`COLOC-XXXXXX`), leur statut (`pending`, `accepted`, `declined`, `expired`) et leur date d'expiration. |
| `expenses` | Enregistre chaque dépense d'un groupe : titre, catégorie, montant d'origine, devise, taux de change figé (`exchange_rate`), montant converti en DZD (`amount_dzd`), type de répartition (`equal`/`custom`), date et chemin éventuel du justificatif. |
| `expense_payers` | Enregistre **qui a payé combien** pour une dépense donnée (`amount_paid` et `amount_paid_dzd`). |
| `expense_shares` | Enregistre **la part de chaque participant** pour une dépense donnée (`share_amount` et `share_amount_dzd`). |
| `settlements` | Enregistre les remboursements entre deux membres (`from_user_id` → `to_user_id`), le montant, la devise, le taux figé, `amount_dzd`, le mode de paiement et le statut (`pending`, `completed`, `refused`). |
| `activity_logs` | Journalise les actions importantes d'un groupe (création/modification/suppression de dépense, remboursement, arrivée/départ de membre) avec `metadata` en JSON. |

#### B. Tables d'archive et système Laravel (11 tables)
| Table | Rôle simple |
|---|---|
| `orphan_archives` | Archive JSON en lecture seule (non exposée par l'API) conservant d'anciennes lignes orphelines historiques (`source_table`, `original_id`, `group_id`, `payload`, `archived_at`). |
| `notifications` | Stocke les notifications en base de données (`ColocNotification`) par utilisateur (`notifiable_type`, `notifiable_id`, `data`, `read_at`). |
| `sessions` | Stocke les sessions actives des utilisateurs connectés via Sanctum SPA (`user_id`, `payload`, `last_activity`). |
| `password_reset_tokens` | Stocke temporairement les jetons de réinitialisation de mot de passe par `email`. |
| `personal_access_tokens` | Table Laravel Sanctum pour d'éventuels jetons d'API associés à un utilisateur (`tokenable_type`, `tokenable_id`). |
| `cache` | Cache applicatif Laravel (notamment utilisé pour mémoriser les taux de change EUR/USD → DZD pendant 6 heures et 7 jours en secours). |
| `cache_locks` | Verrous atomiques utilisés par le système de cache Laravel. |
| `jobs` | File d'attente des tâches asynchrones Laravel. |
| `job_batches` | Suivi des lots de tâches en file d'attente Laravel. |
| `failed_jobs` | Journal des tâches asynchrones ayant échoué. |
| `migrations` | Historique des migrations Laravel déjà exécutées sur `coloc_dz`. |

### 6.2 Explication des relations et des 17 clés étrangères

#### Relations entre les tables (1-1, 1-N, N-N)
- **Relations 1-N (un-à-plusieurs)** :
  - Un **groupe** (`groups`) possède plusieurs **dépenses** (`expenses`), plusieurs **remboursements** (`settlements`), plusieurs **invitations** (`group_invitations`) et plusieurs **journaux d'activité** (`activity_logs`).
  - Une **dépense** (`expenses`) possède plusieurs lignes de **payeurs** (`expense_payers`) et plusieurs lignes de **parts** (`expense_shares`).
  - Un **utilisateur** (`users`) peut créer plusieurs groupes, créer plusieurs dépenses, envoyer ou accepter plusieurs invitations, effectuer plusieurs actions dans `activity_logs`, et être impliqué comme payeur/destinataire dans plusieurs `settlements`.
- **Relations N-N (plusieurs-à-plusieurs)** :
  - **`users` ↔ `groups` (via `group_members`)** : un utilisateur peut appartenir à plusieurs groupes, et un groupe contient plusieurs utilisateurs (avec contrainte d'unicité `(group_id, user_id)`).
  - **`users` ↔ `expenses` (via `expense_payers` et `expense_shares`)** : une dépense peut avoir plusieurs payeurs et plusieurs participants, et un utilisateur peut payer ou participer à plusieurs dépenses.
- **Relations logiques Laravel (sans contrainte SQL `FOREIGN KEY`)** :
  - `users` → `notifications` (`1-N`, relation polymorphe sur `notifiable_type` + `notifiable_id`).
  - `users` → `personal_access_tokens` (`1-N`, relation polymorphe sur `tokenable_type` + `tokenable_id`).
  - `users` → `sessions` (`1-N`, via `user_id`).
  - `users` → `password_reset_tokens` (`1-0..1`, liaison logique via `email`).

#### Les 17 clés étrangères MySQL et leurs règles de suppression
- **`ON DELETE CASCADE`** *(si le parent est supprimé, les enfants sont supprimés automatiquement)* :
  - `group_members.group_id` → `groups.id`
  - `group_invitations.group_id` → `groups.id`
  - `expenses.group_id` → `groups.id`
  - `settlements.group_id` → `groups.id`
  - `activity_logs.group_id` → `groups.id`
  - `expense_payers.expense_id` → `expenses.id`
  - `expense_shares.expense_id` → `expenses.id`
- **`ON DELETE RESTRICT`** *(interdit de supprimer un utilisateur tant qu'il possède des données financières ou une appartenance active)* :
  - `group_members.user_id` → `users.id`
  - `expense_payers.user_id` → `users.id`
  - `expense_shares.user_id` → `users.id`
  - `settlements.from_user_id` → `users.id`
  - `settlements.to_user_id` → `users.id`
- **`ON DELETE SET NULL`** *(si l'utilisateur est supprimé, la référence devient `NULL` sans perdre l'enregistrement)* :
  - `groups.created_by` → `users.id`
  - `group_invitations.invited_by` → `users.id`
  - `group_invitations.accepted_by` → `users.id`
  - `expenses.created_by` → `users.id`
  - `activity_logs.actor_id` → `users.id`

### 6.3 Diagramme ERD complet (Mermaid)

```mermaid
erDiagram
    users {
        bigint id PK
        varchar first_name
        varchar last_name
        varchar name
        varchar email UK
        varchar locale
        char default_currency
        tinyint email_notifications_enabled
        tinyint in_app_notifications_enabled
        varchar password
        timestamp password_changed_at
        timestamp email_verified_at
        timestamp created_at
    }

    groups {
        bigint id PK
        varchar name
        text description
        varchar category
        char currency
        date start_date
        date end_date
        bigint created_by FK "NULL, ON DELETE SET NULL"
        timestamp created_at
        timestamp updated_at
    }

    group_members {
        bigint id PK
        bigint group_id FK "ON DELETE CASCADE"
        bigint user_id FK "ON DELETE RESTRICT"
        varchar role
        timestamp joined_at
        timestamp created_at
    }

    group_invitations {
        bigint id PK
        bigint group_id FK "ON DELETE CASCADE"
        bigint invited_by FK "NULL, ON DELETE SET NULL"
        varchar email
        varchar code UK
        varchar status
        timestamp expires_at
        bigint accepted_by FK "NULL, ON DELETE SET NULL"
        timestamp accepted_at
    }

    expenses {
        bigint id PK
        bigint group_id FK "ON DELETE CASCADE"
        bigint created_by FK "NULL, ON DELETE SET NULL"
        varchar title
        text description
        varchar category
        decimal amount
        char currency
        decimal exchange_rate
        decimal amount_dzd
        varchar split_type
        date expense_date
        varchar receipt_path
        timestamp created_at
    }

    expense_payers {
        bigint id PK
        bigint expense_id FK "ON DELETE CASCADE"
        bigint user_id FK "ON DELETE RESTRICT"
        decimal amount_paid
        decimal amount_paid_dzd
        timestamp created_at
    }

    expense_shares {
        bigint id PK
        bigint expense_id FK "ON DELETE CASCADE"
        bigint user_id FK "ON DELETE RESTRICT"
        decimal share_amount
        decimal share_amount_dzd
        timestamp created_at
    }

    settlements {
        bigint id PK
        bigint group_id FK "ON DELETE CASCADE"
        bigint from_user_id FK "ON DELETE RESTRICT"
        bigint to_user_id FK "ON DELETE RESTRICT"
        decimal amount
        char currency
        decimal exchange_rate
        decimal amount_dzd
        varchar payment_method
        varchar status
        varchar note
        timestamp responded_at
    }

    activity_logs {
        bigint id PK
        bigint group_id FK "ON DELETE CASCADE"
        bigint actor_id FK "NULL, ON DELETE SET NULL"
        varchar action
        varchar subject_type
        bigint subject_id
        json metadata
        timestamp created_at
    }

    notifications {
        char id PK "UUID"
        varchar type
        varchar notifiable_type
        bigint notifiable_id
        text data
        timestamp read_at
        timestamp created_at
    }

    orphan_archives {
        bigint id PK
        varchar source_table
        bigint original_id
        bigint group_id
        json payload
        timestamp archived_at
    }

    sessions {
        varchar id PK
        bigint user_id
        varchar ip_address
        text user_agent
        longtext payload
        int last_activity
    }

    password_reset_tokens {
        varchar email PK
        varchar token
        timestamp created_at
    }

    personal_access_tokens {
        bigint id PK
        varchar tokenable_type
        bigint tokenable_id
        text name
        varchar token UK
        text abilities
        timestamp last_used_at
        timestamp expires_at
    }

    cache {
        varchar key PK
        mediumtext value
        bigint expiration
    }

    cache_locks {
        varchar key PK
        varchar owner
        bigint expiration
    }

    jobs {
        bigint id PK
        varchar queue
        longtext payload
        tinyint attempts
        int reserved_at
        int available_at
        int created_at
    }

    job_batches {
        varchar id PK
        varchar name
        int total_jobs
        int pending_jobs
        int failed_jobs
        longtext failed_job_ids
        int created_at
    }

    failed_jobs {
        bigint id PK
        varchar uuid UK
        text connection
        text queue
        longtext payload
        longtext exception
        timestamp failed_at
    }

    migrations {
        int id PK
        varchar migration
        int batch
    }

    users ||--o{ groups : "created_by (SET NULL)"
    groups ||--o{ group_members : "group_id (CASCADE)"
    users ||--o{ group_members : "user_id (RESTRICT)"

    groups ||--o{ group_invitations : "group_id (CASCADE)"
    users ||--o{ group_invitations : "invited_by (SET NULL)"
    users ||--o{ group_invitations : "accepted_by (SET NULL)"

    groups ||--o{ expenses : "group_id (CASCADE)"
    users ||--o{ expenses : "created_by (SET NULL)"

    expenses ||--o{ expense_payers : "expense_id (CASCADE)"
    users ||--o{ expense_payers : "user_id (RESTRICT)"

    expenses ||--o{ expense_shares : "expense_id (CASCADE)"
    users ||--o{ expense_shares : "user_id (RESTRICT)"

    groups ||--o{ settlements : "group_id (CASCADE)"
    users ||--o{ settlements : "from_user_id (RESTRICT)"
    users ||--o{ settlements : "to_user_id (RESTRICT)"

    groups ||--o{ activity_logs : "group_id (CASCADE)"
    users ||--o{ activity_logs : "actor_id (SET NULL)"

    users ||..o{ notifications : "notifiable_id (polymorphe)"
    users ||..o{ sessions : "user_id (session SPA)"
    users ||..o| password_reset_tokens : "email (reinitialisation)"
    users ||..o{ personal_access_tokens : "tokenable_id (polymorphe)"
```

---

## 7. Architecture du projet

### Frontend (`frontend/src/`)
- **React 19 + Vite** : génère l'interface utilisateur.
- **Routes (`routes/AppRouter.jsx`, `ProtectedRoute.jsx`)** : gère les pages publiques (`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`) et protège les pages privées (`/dashboard`, `/groups`, `/groups/:id`, `/activities`, `/notifications`, `/profile`, `/settings`).
- **Contextes (`context/AuthContext.jsx`, `GroupsContext.jsx`)** : conservent l'état global de l'utilisateur connecté et de ses groupes pour éviter de recharger inutilement les mêmes informations entre les pages.
- **Services (`services/*.js`)** : centralisent tous les appels `fetch` vers Laravel et gèrent le cookie CSRF Sanctum et les erreurs API.
- **Pages & Composants (`pages/`, `components/`)** : affichent les écrans (`ExpensesTab.jsx`, `BalancesTab.jsx`, `SettlementsTab.jsx`, `ActivityTab.jsx`, `CreateGroupModal.jsx`, `GroupCard.jsx`, `Avatar.jsx`, `Modal.jsx`, etc.).

### Backend (`backend/app/`)
- **Routes (`routes/api.php`)** : définissent toutes les URL `/api/...`, protégées par `auth:sanctum` et `scopeBindings()` (pour vérifier qu'une dépense ou un remboursement appartient bien au groupe demandé).
- **FormRequests (`Http/Requests/`)** : valident toutes les données envoyées par le frontend avant d'entrer dans les contrôleurs.
- **Policies (`Policies/GroupPolicy.php`, `ExpensePolicy.php`, `SettlementPolicy.php`)** : vérifient qui a le droit de voir, modifier ou supprimer une ressource.
- **Contrôleurs (`Http/Controllers/Api/*.php`)** : reçoivent la requête validée, appellent les services et renvoient la réponse JSON via des **Resources** (`GroupResource`, `ExpenseResource`, `SettlementResource`, `ActivityLogResource`).
- **Services (`Services/*.php`)** : contiennent toute la logique métier et financière (`ExpenseService`, `GroupBalanceService`, `SettlementService`, `ExchangeRateService`, `ActivityLogService`) avec `BCMath` (`Support/MoneyMath.php`) et transactions SQL.
- **Modèles (`Models/*.php`)** : représentent les tables MySQL et leurs relations Eloquent (`User`, `Group`, `GroupMember`, `GroupInvitation`, `Expense`, `ExpensePayer`, `ExpenseShare`, `Settlement`, `ActivityLog`, `OrphanArchive`).

---

## 8. Déroulement complet d'un exemple (3 colocataires)

Prenons l'exemple concret de **Melissa**, **Amine** et **Sarah** qui emménagent ensemble à Alger :

1. **Inscription et création du groupe**
   - Melissa s'inscrit sur `/register`. Elle crée le groupe **« Colocation Hydra »** (catégorie `Colocation`, devise `DZD`).
   - Laravel crée le groupe, met Melissa en `admin` et génère le code `COLOC-7K4P2X`.
   - Amine et Sarah créent leurs comptes, saisissent `COLOC-7K4P2X` dans « Rejoindre un groupe » et deviennent `member` du groupe.

2. **Ajout des dépenses**
   - **Dépense 1 (Loyer — `45 000 DZD`, part égale)** : Amine paie `45 000 DZD` pour les 3 colocataires.
     - `expense_payers` : Amine = `45 000 DZD`.
     - `expense_shares` : Melissa = `15 000 DZD`, Amine = `15 000 DZD`, Sarah = `15 000 DZD`.
   - **Dépense 2 (Courses — `6 000 DZD`, multi-payeurs, part égale)** : Melissa paie `4 000 DZD` et Sarah paie `2 000 DZD` pour les 3 colocataires.
     - `expense_payers` : Melissa = `4 000 DZD`, Sarah = `2 000 DZD`.
     - `expense_shares` : chacun a une part de `2 000 DZD`.

3. **Calcul des soldes (`GroupBalanceService`)**
   - **Amine** : a payé `45 000`, ses parts valent `15 000 + 2 000 = 17 000` → Solde net = **`+28 000 DZD`** (on lui doit `28 000 DZD`).
   - **Melissa** : a payé `4 000`, ses parts valent `15 000 + 2 000 = 17 000` → Solde net = **`-13 000 DZD`** (elle doit `13 000 DZD`).
   - **Sarah** : a payé `2 000`, ses parts valent `15 000 + 2 000 = 17 000` → Solde net = **`-15 000 DZD`** (elle doit `15 000 DZD`).
   - Vérification : `+28 000 - 13 000 - 15 000 = 0.00 DZD`.
   - Remboursements simplifiés suggérés :
     - Melissa doit `13 000 DZD` à Amine.
     - Sarah doit `15 000 DZD` à Amine.

4. **Remboursements (total et partiel)**
   - Melissa remet `13 000 DZD` en espèces à Amine et déclare le remboursement dans l'onglet « Remboursements » (statut `pending`). Amine reçoit une notification et clique sur **« Confirmer la réception »** (statut `completed`). Le solde de Melissa passe à `0.00 DZD`.
   - Sarah ne rembourse d'abord que `10 000 DZD` par CCP (remboursement partiel). Une fois confirmé par Amine :
     - Le solde d'Amine passe à `+5 000 DZD`.
     - Le solde de Sarah passe à `-5 000 DZD` (il lui reste exactement `5 000 DZD` à régler).
