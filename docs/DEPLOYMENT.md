# Guide d'installation et de déploiement local — ColocDZ

## 1. Prérequis

- PHP `>= 8.3` avec extensions `bcmath`, `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`
- Composer
- Node.js `>= 20` et npm
- Serveur MySQL (base de données `coloc_dz`)

## 2. Configuration du Backend (`backend/`)

1. Installer les dépendances :
   ```bash
   cd backend
   composer install
   ```
2. Copier `.env.example` vers `.env` et générer la clé applicative :
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```
3. Configurer la base MySQL dans `backend/.env` :
   - `DB_CONNECTION=mysql`, `DB_DATABASE=coloc_dz`, `DB_USERNAME`, `DB_PASSWORD`
   - `APP_URL=http://localhost:8000`
   - `FRONTEND_URL=http://localhost:5173`
   - `SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173`
   - `CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`
   - *(Windows / WAMP uniquement si `cURL error 60` sur HTTPS)* : renseigner `EXCHANGE_RATE_CA_BUNDLE` avec le chemin vers un fichier `cacert.pem` valide (utiliser des `/` dans `.env`).
4. Exécuter les migrations (sans `migrate:fresh` sur une base existante) :
   ```bash
   php artisan migrate
   ```
5. Démarrer l'API Laravel :
   ```bash
   php artisan serve --port=8000
   ```

## 3. Configuration du Frontend (`frontend/`)

1. Installer les dépendances :
   ```bash
   cd frontend
   npm install
   ```
2. Copier `.env.example` vers `.env` :
   ```bash
   cp .env.example .env
   ```
   Vérifier la présence de :
   ```env
   VITE_API_URL=http://localhost:8000
   ```
3. Démarrer le serveur Vite :
   ```bash
   npm run dev
   ```

## 4. Points d'attention importants

- **Cohérence `localhost` vs `127.0.0.1` (Cookies Sanctum & Justificatifs)** :
  Les cookies de session Sanctum étant liés au nom d'hôte exact de l'API (`SESSION_DOMAIN=null`), ouvrez le frontend sur `http://localhost:5173` lorsque `VITE_API_URL=http://localhost:8000` (ou utilisez `127.0.0.1` des deux côtés). Cela garantit le bon fonctionnement de l'authentification SPA et du téléchargement des justificatifs protégés (`/api/groups/{group}/expenses/{expense}/receipt`).
- **E-mails (réinitialisation de mot de passe & notifications)** :
  Par défaut, `MAIL_MAILER=log` est configuré dans `.env` : les liens de réinitialisation de mot de passe sont écrits dans `backend/storage/logs/laravel.log` sans envoi SMTP réel. Pour activer l'envoi réel en production, configurer un serveur SMTP (`MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`).

## 5. Tests et build de vérification

- **Tests backend** (exécutés sur SQLite `:memory:` selon `phpunit.xml`) :
  ```bash
  cd backend
  php artisan test
  ```
- **Lint et build production frontend** :
  ```bash
  cd frontend
  npm run lint
  npm run build
  ```
