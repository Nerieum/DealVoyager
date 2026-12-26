# Deal-Voyager

Comparateur de forfaits mobiles français, en ligne sur [deal.doalo.fr](https://deal.doalo.fr).
Il relève les prix de 20 opérateurs toutes les heures et classe les offres selon leur coût sur 12 mois, frais compris. Il n'a ni publicité ni lien rémunéré.

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vue.js](https://img.shields.io/badge/Vue.js-35495E?style=for-the-badge&logo=vue.js&logoColor=4FC08D)
![Nuxt](https://img.shields.io/badge/Nuxt_4-00DC82?style=for-the-badge&logo=nuxt.js&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![Crawlee](https://img.shields.io/badge/Crawlee_4-1F6FEB?style=for-the-badge)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

---

## Fonctionnalités principales

- **Scraping automatisé et contrôlé** : Crawlee + Playwright/Cheerio pour 20 opérateurs, avec retries, sessions, limites de concurrence, détection des blocages et validation avant sauvegarde. Cron horaire, déclenchement manuel, détection 4G/5G et Data Europe/DOM.
- **Classement transparent sur 1 an** : tri basé sur le coût annuel total, avec prix mensuel x 12, carte SIM, frais d'activation et frais de résiliation. Score euro/Go calculé.
- **Frais estimés signalés** : quand un opérateur ne publie pas un frais, le site l'estime et l'indique sur l'offre.
- **Filtres** : curseur de Go, réseau, 5G, data en Europe, opérateur et hausses probables. Ils restent dans l'adresse, donc une recherche se partage.
- **Thème clair et sombre**.
- **Bot Discord** : annonce des nouveaux forfaits et des changements de prix, et alertes de pannes pour la personne qui héberge le site.
- **Liens directs** vers les pages des opérateurs, sans affiliation.
- **Page des frais** : `/frais` compare les frais de chaque opérateur, avec un lien vers leur source officielle.
- **Administration** : `/admin`, protégée par mot de passe, suit la collecte en direct, corrige les frais, signale un opérateur et vide le catalogue.
- **Déploiement Docker sécurisé** : stack complète (frontend, backend, BDD) avec credentials configurables via `.env`, proxy interne Nitro et zéro port exposé inutilement.

---

## Opérateurs couverts

| Opérateur | Type | Réseau | Détection 4G/5G |
|-----------|------|--------|-----------------|
| **Sosh** | MNO low-cost | Orange | Oui |
| **RED by SFR** | MNO low-cost | SFR | Oui |
| **B&You** | MNO low-cost | Bouygues Telecom | Oui |
| **Free Mobile** | MNO | Free | Oui |
| **YouPrice** | MVNO | Orange / SFR / Bouygues Telecom | Oui (multi-réseau) |
| **Coriolis** | MVNO | SFR | Oui |
| **La Poste Mobile** | MVNO | Bouygues Telecom | Oui |
| **NRJ Mobile** | MVNO | Bouygues Telecom | Oui |
| **Auchan Telecom** | MVNO | Bouygues Telecom | Oui |
| **Cdiscount Mobile** | MVNO | Bouygues Telecom | Oui |
| **Carrefour Mobile** | MVNO | Orange | Oui |
| **Syma Mobile** | MVNO | SFR | Oui |
| **Lebara** | MVNO | SFR | Oui |
| **Lycamobile** | MVNO | Bouygues Telecom | Oui |
| **Prixtel** | MVNO | SFR | Oui |
| **Réglo Mobile** | MVNO | SFR | Oui (peut être bloqué, voir ci-dessous) |
| **TeleCoop** | MVNO | Orange | Oui |
| **Akeo Telecom** | MVNO | Orange / Bouygues Telecom | Oui |
| **Nordnet** | MVNO | Orange | Oui |
| **France Téléphone (Bleutel)** | MVNO | Orange / Bouygues Telecom | Oui |

Le site de Réglo Mobile est protégé contre les robots. S'il refuse la collecte, l'opérateur est marqué « bloqué » et n'apparaît pas dans le comparateur : aucun contournement n'est tenté.

### Qualité des données

- Une offre qui n'est plus lue depuis 6 h disparaît du site ; elle est supprimée après 7 jours.
- Un prix qui varie de plus de 40 % est retenu seulement après 3 collectes identiques.
- Un frais connu n'est jamais remplacé par « inconnu », et un nouveau frais doit être lu 3 fois de suite.
- Chaque frais vient d'une source officielle propre à l'opérateur (`backend/src/services/fees.ts`). Une phrase introuvable donne « non communiqué », jamais 0 €.
- Après 3 échecs d'affilée d'un opérateur, le bot prévient les salons réglés avec `/pannes-setup`, puis annonce le rétablissement.

`npm run test:scrapers:live`, dans `backend/`, lance une vraie collecte dans la base de `DATABASE_URL` et affiche ce qui a changé.

---

## Architecture

```text
                    ┌─────────────────────────┐
                    │     Navigateur (port    │
                    │     configurable)       │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐                  ┌───────────────┐
                    │   Frontend Nuxt (SSR)   │                  │  API Discord  │
                    │   Proxy /api/v1/** ─────┼──► Backend ──────► (Bot alerts & │
                    │   Auth HTTP Basic       │    Express:3001  │  Webhooks)    │
                    └─────────────────────────┘        │         └───────────────┘
                                                       ▼
                                                 ┌────────────────┐
                                                 │ PostgreSQL:5432│
                                                 └────────────────┘
```

Seul le port du frontend est exposé. Le backend et PostgreSQL communiquent exclusivement via le réseau Docker interne. Le Backend effectue lui-même ses requêtes sortantes vers l'API de Discord.

| Couche | Technologie | Rôle |
|--------|-------------|------|
| **Frontend** | Nuxt 4 (Vue 3) + Tailwind CSS | Interface utilisateur, SSR, proxy API via Nitro `routeRules` |
| **Backend** | Node.js + Express 5 + discord.js | API REST, orchestration du scraping, alertes via Discord Bot, rate limiting |
| **Scrapers** | Crawlee + Playwright + Cheerio | HTTP prioritaire quand possible, navigateur pour les parcours interactifs, validation centralisée |
| **BDD** | PostgreSQL 15 + Prisma ORM | Stockage des forfaits (`MobilePlan`), paramétrage (`OperatorSettings`), salons d'alertes (`DiscordSubscription`) et de pannes (`OutageChannel`) |
| **Infra** | Docker Compose | Conteneurisation, réseau interne, healthchecks |

---

## Demarrage Rapide

### Prerequis

- [Docker](https://www.docker.com/products/docker-desktop/) (Engine + Compose)
- **4 Go de RAM** minimum (instances Chromium headless pendant le scraping)

### 1. Configuration

```bash
git clone https://github.com/votre-username/Deal-Voyager.git
cd Deal-Voyager
cp .env.example .env
```

Editez le fichier `.env` avec vos propres credentials :

```env
# Admin credentials (OBLIGATOIRE)
DEAL_VOYAGER_ADMIN_USERNAME=votre_identifiant
DEAL_VOYAGER_ADMIN_PASSWORD=votre_mot_de_passe

# Base de données PostgreSQL (OBLIGATOIRE)
DEAL_VOYAGER_POSTGRES_USER=dealvoyager
DEAL_VOYAGER_POSTGRES_PASSWORD=votre_mdp_postgres
DEAL_VOYAGER_POSTGRES_DB=deal_voyager

# Configuration Discord Bot (Requis pour /deal-setup et les alertes automatiques)
DISCORD_CLIENT_ID=votre_client_id_discord
DISCORD_BOT_TOKEN=votre_token_bot_discord

# Port public (optionnel, défaut: 3000)
DEAL_VOYAGER_APP_PORT=3000
DEAL_VOYAGER_CORS_ORIGIN=http://localhost:3000
```

> **Important :** Le déploiement refuse de démarrer si les variables obligatoires ne sont pas définies.

### 2. Lancement

```bash
docker compose up -d --build
```

Le conteneur `backend` execute automatiquement `prisma db push` au demarrage pour creer/mettre a jour le schema.

### Utilisation du proxy de collecte

Le compose démarre un proxy Squid interne nommé `proxy`. Par défaut, Crawlee et
Playwright font transiter les requêtes des scrapers par ce service grâce à :

```env
SCRAPER_PROXY_URLS=http://proxy:3128
```

Le proxy n'expose aucun port sur la machine hôte : seul le réseau Docker de
Deal Voyager peut l'utiliser. Il centralise la sortie HTTP(S) des collecteurs,
mais ne masque pas l'adresse IP publique de votre connexion Internet.

Pour utiliser un ou plusieurs proxies externes, indiquez leurs URL séparées par
des virgules. Les identifiants peuvent être inclus dans chaque URL :

```env
SCRAPER_PROXY_URLS=http://utilisateur:mot_de_passe@proxy.example:3128,https://proxy2.example:8443
```

Pour désactiver complètement le routage par proxy, laissez la valeur vide dans
votre `.env`, puis recréez le backend :

```env
SCRAPER_PROXY_URLS=
```

```bash
docker compose up -d --force-recreate backend
```

Les journaux sont consultables avec `docker compose logs -f proxy backend`.

### 3. Acces

| Service | URL |
|---------|-----|
| **Comparateur** | [http://localhost:3000](http://localhost:3000) |
| **Administration** | [http://localhost:3000/admin](http://localhost:3000/admin) |

L'API n'est pas exposee directement - toutes les requetes `/api/v1/*` passent par le proxy Nuxt.

### 4. Premier Scraping

1. Rendez-vous sur la [page d'administration](http://localhost:3000/admin) (authentification HTTP Basic).
2. Cliquez sur **Lancer la collecte**.
3. Patientez 1 a 2 minutes - la page suit la progression automatiquement.
4. Les offres apparaissent sur l'accueil une fois le scraping termine.

### 5. Configuration du Bot Discord (Optionnel)

Pour permettre à votre communauté de recevoir des alertes automatiques lors de changements de prix :
1. Créez une application sur le [Discord Developer Portal](https://discord.com/developers/applications).
2. Ajoutez un Bot à l'application et récupérez son Token.
3. Renseignez les variables correspondantes dans votre `.env` :
   ```env
   DISCORD_CLIENT_ID=votre_client_id
   DISCORD_BOT_TOKEN=votre_token_app
   ```
4. Redémarrez vos conteneurs (`docker compose up -d --build`). Le bouton "Inviter le Bot" de l'accueil utilisera désormais votre Client ID.
5. Une fois le bot invité sur un serveur Discord, un membre ayant la permission « Gérer le serveur » tape `/deal-setup` dans le salon souhaité. Le bot y publie un message par collecte, seulement s'il y a un nouveau forfait ou un changement de prix ou de data. `/deal-stop` arrête les alertes.
6. Pour être prévenu des pannes, le propriétaire de l'application Discord tape `/pannes-setup` dans un salon privé. `/pannes-stop` arrête ces messages. Les autres membres ne peuvent pas utiliser ces deux commandes.

### 6. Mesure d'audience (Optionnel)

[Umami](https://umami.is) compte les visites et les clics « Voir chez l'opérateur », sans cookie. Rien n'est chargé tant que `UMAMI_WEBSITE_ID` est vide.

1. Renseignez `UMAMI_APP_SECRET` (`openssl rand -hex 32`), puis créez sa base :
   `docker compose exec db sh -c 'createdb -U "$POSTGRES_USER" umami'`
2. Démarrez-le : `docker compose --profile audience up -d umami`
3. Ouvrez `http://localhost:3002` (identifiants par défaut `admin` / `umami`) et **changez tout de suite le mot de passe**.
4. Ajoutez le site, puis renseignez `UMAMI_URL=http://umami:3000` et `UMAMI_WEBSITE_ID` avant de relancer le frontend.

Le script et les envois passent par le site (`/u/`) ; `/admin` n'est pas suivi.

---

## Securité & Privacy

| Mesure | Détail |
|--------|--------|
| **Pas de credentials par défaut** | Aucun fallback `admin/secret`. Variables d'environnement obligatoires. |
| **Comparaison timing-safe** | Mots de passe comparés via XOR constant-time (backend + frontend). |
| **Sécurité par l'obscurité** | Le bouton `/admin` n'est pas affiché publiquement dans l'interface. |
| **Rate limiting** | 10 tentatives max par IP sur 15 min (backend et page `/admin`). |
| **API interne** | Le backend n'est pas exposé : les appels web passent par le proxy inverse Nitro du frontend. |
| **Proxy de collecte** | Squid accepte uniquement le trafic du réseau Docker et n'expose aucun port public. |
| **PostgreSQL isolé** | Port 5432 non exposé, accessible uniquement via le réseau Docker. |
| **CORS restreint** | Whitelist configurable au lieu de `origin: *`. |
| **Auth header transmis** | Le header HTTP Basic du navigateur est stocké côté serveur (`useState`) et réutilisé pour les appels API. |

---

## Endpoints API (`/api/v1`)

Tous accessibles via le proxy frontend. Les routes marquees d'un cadenas necessitent l'authentification Basic.

| Methode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/deals` | | Les offres a jour, triees par score. |
| `GET` | `/stats` | | Nombre d'offres et date de la derniere collecte. |
| `GET` | `/scrape` | Oui | Detail de la derniere collecte, operateur par operateur. |
| `GET` | `/operators` | | Configuration par operateur (SIM, frais, fairplay). |
| `POST` | `/scrape` | Oui | Declenche le scraping global. |
| `PUT` | `/operators/:name/simprice` | Oui | Met a jour les frais (SIM, activation, resiliation). |
| `PUT` | `/operators/:name/fairplay` | Oui | Bascule le label Fairplay. |
| `DELETE` | `/clear` | Oui | Purge la base de donnees. |

---

## Structure du Projet

```text
Deal-Voyager/
├── backend/
│   ├── src/
│   │   ├── controllers/        # Logique de reponse HTTP
│   │   ├── middlewares/        # Auth Basic + rate limiting
│   │   ├── services/
│   │   │   ├── quality.ts      # Controle des valeurs lues et fraicheur
│   │   │   └── scrapers/       # Un fichier par operateur
│   │   │       ├── sosh.scraper.ts
│   │   │       ├── red.scraper.ts
│   │   │       ├── byou.scraper.ts
│   │   │       ├── free.scraper.ts
│   │   │       ├── youprice.scraper.ts
│   │   │       ├── coriolis.scraper.ts
│   │   │       ├── laposte.scraper.ts
│   │   │       ├── nrj.scraper.ts
│   │   │       ├── auchan.scraper.ts
│   │   │       ├── cdiscount.scraper.ts
│   │   │       ├── carrefour.scraper.ts
│   │   │       ├── syma.scraper.ts
│   │   │       ├── lebara.scraper.ts
│   │   │       ├── lycamobile.scraper.ts
│   │   │       ├── prixtel.scraper.ts
│   │   │       ├── reglo.scraper.ts
│   │   │       ├── telecoop.scraper.ts
│   │   │       ├── akeo.scraper.ts
│   │   │       ├── nordnet.scraper.ts
│   │   │       ├── francetelephone.scraper.ts
│   │   │       ├── ei-telecom.ts   # Commun a NRJ, Auchan et Cdiscount
│   │   │       └── types.ts
│   │   ├── routes/
│   │   └── lib/                # Prisma Client
│   ├── prisma/schema.prisma
│   ├── entrypoint.sh
│   └── Dockerfile
│
├── frontend/
│   ├── components/             # DealCard, DataSlider, OperatorBadge...
│   ├── layouts/
│   ├── middleware/             # Auth HTTP Basic (route middleware)
│   ├── pages/                 # Accueil + Admin
│   ├── assets/css/
│   └── Dockerfile
│
├── compose.yml
├── .env.example                # Template de configuration
├── CHANGELOG.md
└── README.md
```

---

## Deploiement sur un Serveur

Pour exposer Deal-Voyager sur un domaine avec HTTPS, ajoutez un reverse proxy (Caddy recommande) devant le frontend :

```yaml
# Exemple Caddyfile
deal-voyager.mondomaine.fr {
    reverse_proxy frontend:3000
}
```

Pensez a :
- Rediriger les ports 80/443 sur votre routeur
- Pointer le DNS vers l'IP publique de votre serveur
- Mettre a jour `DEAL_VOYAGER_APP_PORT` si necessaire

## Licence

**GNU General Public License v3.0** - Voir [LICENSE](LICENSE.txt).
