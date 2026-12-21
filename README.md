# ColocDZ

Application web de gestion des dépenses partagées, des soldes et des remboursements entre plusieurs personnes (colocataires, amis, étudiants ou voyageurs).

## Fonctionnalités implémentées

- **Authentification SPA sécurisée** : inscription, connexion, déconnexion, persistance de session et réinitialisation de mot de passe via Laravel Sanctum (cookies `HttpOnly` + protection CSRF).
- **Tableau de bord réel** : synthèse financière personnelle (à payer, à recevoir, solde net, total payé, dépenses du mois), graphique sur 6 mois, répartition par catégorie, remboursements en attente à confirmer et activité récente.
- **Gestion des groupes** : création, modification, suppression (bloquée s'il reste des dettes ou remboursements `pending`), rôles `admin` / `member`, transfert du rôle administrateur, départ et retrait de membres.
- **Invitations par code** : génération automatique d'un code unique (`COLOC-XXXXXX`, valable 7 jours, réutilisable par plusieurs utilisateurs) et jonction par code.
- **Dépenses partagées** : création, modification et suppression avec multi-payeurs, sélection des participants, répartition égale (avec distribution des centimes restants) ou personnalisée, filtres, recherche, pagination et upload de justificatifs (JPG, PNG, WEBP, PDF jusqu'à 5 Mo).
- **Multi-devises (`DZD`, `EUR`, `USD`)** : récupération automatique du taux de change vers `DZD` via `open.er-api.com` (avec cache et ajustement manuel), taux figé sur chaque dépense et calcul exclusif en `DECIMAL` / `BCMath`.
- **Soldes & Remboursements** : calcul automatique des soldes nets, simplification gloutonne des dettes, déclaration de remboursements partiels ou totaux (`cash`, `bank_transfer`, `ccp`) et confirmation/refus par le destinataire.
- **Historique & Notifications** : journal d'activité par groupe et page globale `/activities`, notifications en base de données (`member.joined`, `expense.created`, `expense.updated`, `settlement.declared`, `settlement.completed`, `settlement.refused`).
- **Profil & Paramètres** : modification des informations personnelles, changement de mot de passe, préférences persistées (`locale`, `default_currency`, toggles de notifications) et suppression sécurisée du compte.

## Stack technique

- **Frontend** : React 19 + Vite 8 + React Router v7 (`frontend/`)
- **Backend** : Laravel 13 (PHP ^8.3) + Laravel Sanctum 4 (`backend/`)
- **Base de données** : MySQL (`coloc_dz`)

## Structure du projet

- `backend/` : API REST Laravel, modèles Eloquent, services financiers BCMath, Policies, FormRequests, migrations et tests PHPUnit.
- `frontend/` : interface React SPA, contextes (`AuthContext`, `GroupsContext`), services HTTP (`authService`, `groupsService`, `financeService`, `dashboardService`, `notificationsService`, `profileService`, `settingsService`).
- `docs/` : décisions d'architecture (`ADR.md`) et guide d'installation/déploiement (`DEPLOYMENT.md`).

## Vérifications rapides

- **Backend** : `cd backend && php artisan test`
- **Frontend** : `cd frontend && npm run lint && npm run build`

## Équipe & Cadre

Projet réalisé dans le cadre du cours de Génie Logiciel.
