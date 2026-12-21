# Diagrammes ColocDZ

Ce dossier regroupe les 14 diagrammes Mermaid du projet **ColocDZ**.

## 1. Diagramme Entité-Association (`erd.mmd`)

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

## 2. Diagramme de cas d'utilisation (`cas_utilisation.mmd`)

```mermaid
flowchart LR
    V(["👤 Visiteur"])
    M(["👤 Membre"])
    A(["👤 Administrateur du groupe"])
    API(["⚙️ API de taux de change"])

    subgraph SYS["Système ColocDZ"]
        direction TB
        UC1([S'inscrire])
        UC2([Se connecter])
        UC3([Réinitialiser le mot de passe])
        UC4([Consulter le tableau de bord])
        UC5([Créer un groupe])
        UC6([Rejoindre un groupe avec un code])
        UC7([Consulter les membres])
        UC8([Ajouter une dépense])
        UC9([Modifier ou supprimer une dépense])
        UC10([Joindre un justificatif])
        UC11([Consulter les soldes])
        UC12([Déclarer un remboursement])
        UC13([Confirmer ou refuser un remboursement])
        UC14([Consulter l'historique d'activités])
        UC15([Gérer les notifications])
        UC16([Modifier le profil et le mot de passe])
        UC17([Gérer les paramètres])
        UC18([Supprimer son compte])
        UC19([Quitter un groupe])
        UC20([Transférer le rôle admin])
        UC21([Retirer un membre])
        UC22([Modifier ou supprimer le groupe])
        UC23([Obtenir le taux de change])
    end

    V --> UC1
    V --> UC2
    V --> UC3

    M --> UC4
    M --> UC5
    M --> UC6
    M --> UC7
    M --> UC8
    M --> UC9
    M --> UC11
    M --> UC12
    M --> UC13
    M --> UC14
    M --> UC15
    M --> UC16
    M --> UC17
    M --> UC18
    M --> UC19

    A --> UC20
    A --> UC21
    A --> UC22
    A -. "hérite de Membre" .-> M

    UC8 -. "«include»" .-> UC23
    UC8 -. "«extend»" .-> UC10
    UC23 --> API
    UC12 -. "«include»" .-> UC11
```

## 3. Diagramme de classes (`classes.mmd`)

```mermaid
classDiagram
    direction LR

    class User {
        +bigint id
        +string first_name
        +string last_name
        +string name
        +string email
        +string password
        +string locale
        +string default_currency
        +bool email_notifications_enabled
        +bool in_app_notifications_enabled
        +datetime password_changed_at
        +groups()
        +expensesPaid()
        +settlementsSent()
        +settlementsReceived()
    }

    class Group {
        +bigint id
        +string name
        +string description
        +string category
        +string currency
        +date start_date
        +date end_date
        +bigint created_by
        +members()
        +expenses()
        +settlements()
        +invitations()
    }

    class GroupMember {
        +bigint id
        +bigint group_id
        +bigint user_id
        +string role
        +datetime joined_at
    }

    class GroupInvitation {
        +bigint id
        +string code
        +string status
        +datetime expires_at
        +bigint invited_by
        +bigint accepted_by
        +isExpired() bool
    }

    class Expense {
        +bigint id
        +string title
        +string category
        +decimal amount
        +string currency
        +decimal exchange_rate
        +decimal amount_dzd
        +string split_type
        +date expense_date
        +string receipt_path
        +payers()
        +shares()
    }

    class ExpensePayer {
        +decimal amount_paid
        +decimal amount_paid_dzd
    }

    class ExpenseShare {
        +decimal share_amount
        +decimal share_amount_dzd
    }

    class Settlement {
        +bigint id
        +bigint from_user_id
        +bigint to_user_id
        +decimal amount
        +string currency
        +decimal exchange_rate
        +decimal amount_dzd
        +string payment_method
        +string status
        +string note
        +datetime responded_at
    }

    class ActivityLog {
        +bigint id
        +string action
        +string subject_type
        +bigint subject_id
        +json metadata
    }

    class OrphanArchive {
        +string source_table
        +bigint original_id
        +json payload
    }

    class ExpenseService {
        +create(Group, User, array) Expense
        +update(Expense, array) Expense
        +delete(Expense)
    }

    class GroupBalanceService {
        +computeBalances(Group) array
        +simplifyDebts(array) array
        +getMaxDeclarableSettlementDzd() decimal
    }

    class SettlementService {
        +declare(Group, User, array) Settlement
        +confirm(Settlement)
        +refuse(Settlement)
    }

    class ExchangeRateService {
        +getRate(string currency) decimal
    }

    class ActivityLogService {
        +log(Group, User, string action, Model subject)
    }

    class MoneyMath {
        <<utility>>
        +normalize(string) string
        +splitEqually(string, int) array
    }

    class GroupPolicy {
        +view()
        +update()
        +delete()
    }

    class ExpensePolicy {
        +update()
        +delete()
    }

    class SettlementPolicy {
        +confirm()
        +refuse()
    }

    class ColocNotification {
        +string type
        +json data
        +datetime read_at
    }

    User "1" --> "0..*" Group : crée
    User "1" --> "0..*" GroupMember
    Group "1" *-- "1..*" GroupMember
    Group "1" *-- "0..*" GroupInvitation
    Group "1" *-- "0..*" Expense
    Group "1" *-- "0..*" Settlement
    Group "1" *-- "0..*" ActivityLog
    Expense "1" *-- "1..*" ExpensePayer
    Expense "1" *-- "1..*" ExpenseShare
    User "1" --> "0..*" ExpensePayer
    User "1" --> "0..*" ExpenseShare
    User "1" --> "0..*" Settlement : from / to
    User "1" --> "0..*" ActivityLog : acteur
    User "1" --> "0..*" ColocNotification

    ExpenseService ..> Expense
    ExpenseService ..> MoneyMath
    ExpenseService ..> ExchangeRateService
    ExpenseService ..> ActivityLogService
    SettlementService ..> Settlement
    SettlementService ..> GroupBalanceService
    SettlementService ..> ActivityLogService
    GroupBalanceService ..> MoneyMath
    ActivityLogService ..> ActivityLog
    GroupPolicy ..> Group
    ExpensePolicy ..> Expense
    SettlementPolicy ..> Settlement
```

## 4. Diagramme de séquence — Inscription et connexion (`sequence_inscription_connexion.mmd`)

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant R as React (Register.jsx / Login.jsx)
    participant S as authService.js
    participant L as Laravel (AuthController)
    participant DB as MySQL

    Note over U,DB: Inscription
    U->>R: Remplit le formulaire d'inscription
    R->>S: register(data)
    S->>L: GET /sanctum/csrf-cookie
    L-->>S: Cookie XSRF-TOKEN
    S->>L: POST /api/register
    L->>L: RegisterRequest valide les données
    L->>DB: INSERT users (mot de passe haché)
    DB-->>L: Utilisateur créé
    L->>L: Connexion et session créée
    L-->>S: 201 JSON utilisateur
    S-->>R: Utilisateur connecté
    R-->>U: Redirection vers /dashboard

    Note over U,DB: Connexion
    U->>R: Saisit email et mot de passe
    R->>S: login(credentials)
    S->>L: POST /api/login
    L->>DB: SELECT users WHERE email
    DB-->>L: Utilisateur
    alt Identifiants valides
        L->>L: Régénère la session
        L-->>S: 200 JSON utilisateur
        S-->>R: Succès
        R-->>U: Accès au /dashboard
    else Identifiants invalides
        L-->>S: 422 Erreur
        S-->>R: Message d'erreur
        R-->>U: Affiche l'erreur
    end
```

## 5. Diagramme de séquence — Création de groupe et invitation (`sequence_groupe_invitation.mmd`)

```mermaid
sequenceDiagram
    autonumber
    actor M as Melissa (admin)
    actor A as Amine
    participant R as React
    participant L as Laravel
    participant DB as MySQL

    M->>R: Remplit CreateGroupModal
    R->>L: POST /api/groups
    L->>L: StoreGroupRequest valide
    L->>DB: BEGIN TRANSACTION
    L->>DB: INSERT groups
    L->>DB: INSERT group_members (role = admin)
    L->>DB: INSERT group_invitations (COLOC-XXXXXX, 7 jours)
    L->>DB: INSERT activity_logs
    L->>DB: COMMIT
    L-->>R: 201 groupe + code d'invitation
    R-->>M: Affiche le code à copier
    M-->>A: Partage le code COLOC-XXXXXX

    A->>R: Saisit le code dans Rejoindre un groupe
    R->>L: POST /api/invitations/join
    L->>DB: SELECT group_invitations WHERE code
    DB-->>L: Invitation
    L->>L: Vérifie expiration, statut, non déjà membre
    alt Code valide
        L->>DB: INSERT group_members (role = member)
        L->>DB: INSERT activity_logs
        L->>DB: INSERT notifications (autres membres)
        L-->>R: 200 groupe
        R-->>A: Redirection vers /groups/:id
    else Code invalide ou expiré
        L-->>R: 422 Erreur
        R-->>A: Affiche l'erreur
    end
```

## 6. Diagramme de séquence — Ajout d'une dépense (`sequence_depense.mmd`)

```mermaid
sequenceDiagram
    autonumber
    actor U as Membre
    participant R as ExpensesTab.jsx
    participant F as financeService.js
    participant C as ExpenseController
    participant P as ExpensePolicy / GroupPolicy
    participant ES as ExpenseService
    participant X as ExchangeRateService
    participant API as open.er-api.com
    participant DB as MySQL

    U->>R: Choisit devise EUR
    R->>F: getExchangeRate(EUR)
    F->>C: GET /api/exchange-rates?currency=EUR
    C->>X: getRate(EUR)
    alt Taux en cache (6 h)
        X-->>C: Taux du cache
    else Cache expiré
        X->>API: Requête du taux
        API-->>X: Taux EUR vers DZD
        X->>X: Met en cache 6 h et 7 jours en secours
        X-->>C: Taux
    end
    C-->>R: Taux affiché (modifiable)

    U->>R: Remplit titre, montant, payeurs, participants, justificatif
    R->>F: createExpense(FormData)
    F->>C: POST /api/groups/{group}/expenses
    C->>P: L'utilisateur est membre du groupe ?
    P-->>C: Autorisé
    C->>C: StoreExpenseRequest valide
    C->>ES: create(group, user, data)
    ES->>DB: BEGIN et lockForUpdate sur le groupe
    ES->>ES: Calcule amount_dzd = amount x taux
    ES->>ES: Vérifie somme des payeurs = montant total
    alt Répartition égale
        ES->>ES: MoneyMath.splitEqually (centimes répartis)
    else Répartition personnalisée
        ES->>ES: Vérifie somme des parts = montant total
    end
    ES->>DB: INSERT expenses
    ES->>DB: INSERT expense_payers
    ES->>DB: INSERT expense_shares
    ES->>DB: INSERT activity_logs
    ES->>DB: INSERT notifications
    ES->>DB: COMMIT
    ES-->>C: Dépense créée
    C-->>R: 201 ExpenseResource
    R-->>U: Dépense affichée, soldes recalculés
```

## 7. Diagramme de séquence — Remboursement (`sequence_remboursement.mmd`)

```mermaid
sequenceDiagram
    autonumber
    actor Me as Melissa (débitrice)
    actor Am as Amine (créancier)
    participant R as React
    participant C as SettlementController
    participant SS as SettlementService
    participant BS as GroupBalanceService
    participant DB as MySQL

    Me->>R: Clique sur Déclarer ce remboursement
    R->>C: POST /api/groups/{group}/settlements
    C->>C: Valide (destinataire, montant, mode de paiement)
    C->>SS: declare(group, Melissa, data)
    SS->>DB: BEGIN et lockForUpdate sur les remboursements pending
    SS->>BS: getMaxDeclarableSettlementDzd()
    BS-->>SS: Dette restante (pending déduits)
    alt Montant <= dette restante
        SS->>DB: INSERT settlements (status = pending)
        SS->>DB: INSERT activity_logs
        SS->>DB: INSERT notifications pour Amine
        SS->>DB: COMMIT
        SS-->>R: 201 remboursement pending
        R-->>Me: En attente de confirmation
    else Montant trop élevé
        SS->>DB: ROLLBACK
        SS-->>R: 422 dépasse la dette
    end

    Am->>R: Ouvre l'onglet Remboursements
    alt Confirmation
        R->>C: POST .../settlements/{id}/confirm
        C->>C: SettlementPolicy (seul to_user_id)
        C->>SS: confirm(settlement)
        SS->>DB: UPDATE status = completed, responded_at
        SS->>DB: INSERT activity_logs et notifications
        SS-->>R: 200
        R-->>Am: Soldes mis à jour
    else Refus
        R->>C: POST .../settlements/{id}/refuse
        C->>SS: refuse(settlement)
        SS->>DB: UPDATE status = refused
        SS-->>R: 200
        R-->>Am: Dette inchangée
    end
```

## 8. Diagramme d'activité — Parcours général (`activites_general.mmd`)

```mermaid
flowchart TD
    Start((Début)) --> Auth{Compte existant ?}
    Auth -- Non --> Reg[S'inscrire]
    Auth -- Oui --> Log[Se connecter]
    Reg --> Dash[Tableau de bord]
    Log --> Dash

    Dash --> Grp{Appartient à un groupe ?}
    Grp -- Non --> Choix{Action}
    Choix -- Créer --> Create[Créer un groupe et obtenir le code COLOC-XXXXXX]
    Choix -- Rejoindre --> Join[Saisir le code d'invitation]
    Join --> Valid{Code valide et non expiré ?}
    Valid -- Non --> Join
    Valid -- Oui --> InGroup
    Create --> InGroup[Accéder au groupe]
    Grp -- Oui --> InGroup

    InGroup --> Act{Que faire ?}
    Act -- Dépense --> Exp[Ajouter une dépense]
    Act -- Soldes --> Bal[Consulter les soldes]
    Act -- Remboursement --> Set[Déclarer un remboursement]
    Act -- Historique --> Hist[Consulter l'activité]

    Exp --> Recalc[Recalcul des soldes et notifications]
    Recalc --> InGroup
    Bal --> InGroup
    Hist --> InGroup

    Set --> Pending[Statut pending]
    Pending --> Resp{Le destinataire répond}
    Resp -- Confirme --> Done[Statut completed, soldes mis à jour]
    Resp -- Refuse --> Ref[Statut refused, dette inchangée]
    Done --> InGroup
    Ref --> InGroup
```

## 9. Diagramme d'activité — Création d'une dépense (`activites_depense.mmd`)

```mermaid
flowchart TD
    S((Début)) --> A[Ouvrir l'onglet Dépenses]
    A --> B[Saisir titre, catégorie, montant, date]
    B --> C{Devise ?}
    C -- DZD --> D[Taux = 1]
    C -- EUR ou USD --> E[Récupérer le taux via l'API et le cache]
    E --> E2[Ajuster le taux si besoin]
    D --> F
    E2 --> F[Choisir les payeurs et leurs montants]
    F --> G{Somme payée = montant total ?}
    G -- Non --> F
    G -- Oui --> H{Type de répartition}
    H -- Égale --> I[Division BCMath, centimes distribués]
    H -- Personnalisée --> J[Saisir la part de chaque participant]
    J --> K{Somme des parts = total ?}
    K -- Non --> J
    K -- Oui --> L
    I --> L[Joindre un justificatif, optionnel]
    L --> M[Transaction SQL : expenses, payers, shares, logs]
    M --> N[Notifier les membres]
    N --> O[Recalculer les soldes]
    O --> Fin((Fin))
```

## 10. Diagramme d'état — Remboursement (`etat_remboursement.mmd`)

```mermaid
stateDiagram-v2
    [*] --> pending : Le débiteur déclare le remboursement
    pending --> completed : Le destinataire confirme la réception
    pending --> refused : Le destinataire refuse
    completed --> [*]
    refused --> [*]

    note right of pending
        Les soldes ne changent pas
        mais le montant est réservé
    end note
    note right of completed
        Les soldes nets sont mis à jour
    end note
```

## 11. Diagramme d'état — Invitation (`etat_invitation.mmd`)

```mermaid
stateDiagram-v2
    [*] --> pending : Groupe créé, code généré (7 jours)
    pending --> accepted : Un membre rejoint avec le code
    accepted --> accepted : D'autres membres rejoignent (code actif)
    pending --> declined : Refusée
    pending --> expired : Date expires_at dépassée
    accepted --> expired : Date expires_at dépassée
    declined --> [*]
    expired --> [*]
```

## 12. Diagramme d'état — Membre d'un groupe (`etat_membre.mmd`)

```mermaid
stateDiagram-v2
    [*] --> Admin : Création du groupe
    [*] --> Membre : Rejoint avec un code
    Membre --> Admin : Reçoit le rôle (transfert)
    Admin --> Membre : Transfère son rôle
    Membre --> Quitte : Quitte ou est retiré (solde = 0 et aucun pending)
    Admin --> Quitte : Seul membre restant
    Quitte --> [*]
```

## 13. Diagramme de composants (`composants.mmd`)

```mermaid
flowchart LR
    subgraph FE["Frontend : React 19 + Vite"]
        direction TB
        Pages["Pages et composants<br/>Dashboard, Groups, GroupDetails, Settings..."]
        Ctx["Contextes<br/>AuthContext, GroupsContext"]
        Svc["Services<br/>authService, groupsService, financeService..."]
        Router["AppRouter + ProtectedRoute"]
        Router --> Pages
        Pages --> Ctx
        Pages --> Svc
        Ctx --> Svc
    end

    subgraph BE["Backend : Laravel 13"]
        direction TB
        Routes["routes/api.php + Sanctum"]
        Req["FormRequests"]
        Pol["Policies"]
        Ctrl["Contrôleurs + Resources"]
        Serv["Services métier<br/>ExpenseService, SettlementService,<br/>GroupBalanceService, ExchangeRateService,<br/>ActivityLogService"]
        Mod["Modèles Eloquent"]
        Routes --> Req --> Ctrl
        Ctrl --> Pol
        Ctrl --> Serv
        Serv --> Mod
    end

    subgraph DBS["Base de données"]
        MySQL[("MySQL 8.4<br/>coloc_dz")]
    end

    EXT["API externe<br/>open.er-api.com"]
    FS[("Stockage privé<br/>justificatifs")]

    Svc -- "HTTP / JSON + CSRF" --> Routes
    Mod -- "SQL InnoDB" --> MySQL
    Serv -- "HTTP" --> EXT
    Serv --> FS
```

## 14. Diagramme de déploiement (`deploiement.mmd`)

```mermaid
flowchart TB
    subgraph CLIENT["💻 Poste client"]
        Browser["Navigateur Web<br/>(Chrome, Firefox...)"]
    end

    subgraph DEV["🖥️ Serveur / Machine de développement"]
        subgraph NODE["Node.js"]
            Vite["Serveur Vite<br/>React 19<br/>localhost:5173"]
        end
        subgraph PHP["PHP 8.x"]
            Laravel["Laravel 13 + Sanctum<br/>API /api/...<br/>localhost:8000"]
            Storage["storage/app/private<br/>(justificatifs)"]
        end
        subgraph SQL["MySQL 8.4"]
            DB[("coloc_dz<br/>InnoDB, 20 tables")]
        end
    end

    subgraph CLOUD["☁️ Service externe"]
        ER["open.er-api.com<br/>Taux de change"]
    end

    Browser -- "HTTP :5173" --> Vite
    Browser -- "HTTP /api + cookies de session" --> Laravel
    Laravel -- "SQL :3306" --> DB
    Laravel --> Storage
    Laravel -- "HTTPS" --> ER
```
