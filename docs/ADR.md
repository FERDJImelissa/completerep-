# Architecture Decision Records (ADR) — ColocDZ

## ADR-001 : Authentification SPA Stateful via Laravel Sanctum
- **Décision** : Utiliser l'authentification par cookies de session `HttpOnly` de Laravel Sanctum (`$middleware->statefulApi()`, `/sanctum/csrf-cookie`, `X-XSRF-TOKEN`) plutôt que des tokens stockés dans `localStorage`.
- **Motivation** : Réduire l'exposition aux attaques XSS tout en conservant la compatibilité avec le frontend React (`credentials: "include"`).

## ADR-002 : Précision financière stricte (`DECIMAL` + `BCMath`)
- **Décision** : Tous les montants en base MySQL sont stockés en `DECIMAL(15, 2)` et les taux de change en `DECIMAL(12, 6)`. Tous les calculs côté PHP (`MoneyMath`, `GroupBalanceService`, `ExpenseService`, `SettlementService`) utilisent exclusivement `bcmath` (zéro `float` dans la logique métier).
- **Motivation** : Éviter les erreurs d'arrondi binaire et garantir que la somme des parts et des paiements correspond exactement au total de chaque dépense, et que la somme des soldes nets d'un groupe vaut toujours `0.00`.

## ADR-003 : Taux de change figé par transaction et fournisseur compatible DZD
- **Décision** : `ExchangeRateService` interroge `https://open.er-api.com/v6/latest/{currency}` (car Frankfurter API ne prend pas en charge le `DZD`), met le taux en cache (6 h) avec un cache de secours (7 jours) en cas de panne externe, et autorise un ajustement manuel côté formulaire. Le taux appliqué et le montant `amount_dzd` sont enregistrés sur chaque dépense et remboursement.
- **Motivation** : Garantir que l'historique financier des anciennes dépenses n'est jamais altéré lorsque le taux du marché évolue.

## ADR-004 : Règles d'intégrité des groupes et des suppressions de comptes
- **Décision** :
  - Un membre ayant un solde non nul ou des remboursements `pending` ne peut pas quitter le groupe ni en être retiré.
  - Un administrateur doit transférer son rôle avant de quitter un groupe contenant d'autres membres ; s'il est seul et soldé, son départ supprime le groupe devenu vide.
  - La suppression d'un groupe ou d'un compte (`DELETE /api/settings/account`) est bloquée si l'utilisateur possède un solde non réglé, un rôle d'unique administrateur ou un historique financier partagé avec d'autres membres.
- **Motivation** : Préserver l'intégrité référentielle et les comptes des autres colocataires.

## ADR-005 : Justificatifs protégés sur disque privé
- **Décision** : Les justificatifs (images/PDF, max 5 Mo) sont enregistrés sur le disque `local` (non public) et servis uniquement via `GET /api/groups/{group}/expenses/{expense}/receipt` après vérification de `ExpensePolicy::view`.
- **Motivation** : Empêcher tout accès public direct aux pièces justificatives d'un groupe.
