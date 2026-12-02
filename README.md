# PartIVA

**Studio PCB B2B** — Du cahier des charges à la carte électronique fabriquée : exigences, schematic, placement, routage contrôlé et exports fabrication.

> Refonte en cours : la fonctionnalité « pièces » a été retirée. Voir [docs/roadmap/REFONTE_PCB_ONLY.md](docs/roadmap/REFONTE_PCB_ONLY.md).

**Positionnement :** [docs/positioning.md](docs/positioning.md)

---

## 1. Stack

| Composant | Version |
|---|---|
| Next.js | 16.4.0 |
| React | 19.3.0 |
| Prisma | 7.10.0 |
| TypeScript | 5.9.3 |
| Tailwind | 4.3.3 |
| BetterAuth | 1.7.7 |
| Zod | 4.6.5 |
| Playwright | 1.64.0 |
| PostgreSQL | Neon (pgvector 0.8.0) |

---

## 2. Démarrage rapide

### 2.1 Prérequis

- Node.js ≥ 22
- npm ≥ 10
- PostgreSQL (Neon recommandé)

### 2.2 Installation

```bash
npm install
```

### 2.3 Variables d'environnement

Voir [docs/deployment.md](docs/deployment.md).

### 2.4 Base de données

```bash
npx prisma migrate deploy
npx prisma db seed
```

### 2.5 Développement

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

---

## 3. Scripts

| Script | Objet |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build production |
| `npm start` | Serveur production |
| `npm run lint` | ESLint |
| `npm run format` | Prettier (écriture) |
| `npm run format:check` | Prettier (vérification) |
| `npm run typecheck` | TypeScript |
| `npm run db:seed` | Seed DB |
| `npm run test:e2e` | Tests E2E Playwright |

---

## 4. Architecture

Voir [docs/architecture.md](docs/architecture.md).

**Flux de données :** Neon sert de bac de transit ; la BDD locale Tauri conserve les projets PCB complets et l'audit des composants. Une sync unidirectionnelle confirmée marque les lignes `syncedAt`, puis un cron les purge après 24 h. La recherche de projets similaires tourne sur l'index FTS5 local en mode desktop.

---

## 5. État du projet

| Phase | Objet | Statut |
|---|---|---|
| E1 → E9 | Fondations, recherche, desktop | ✅ |
| E10 → E16 | Purge dettes, validation, 3D | ✅ |
| E17 → E21 | Clôture dettes, auth Vercel | ✅ |
| E22 → E24 | Refonte UI, CRUD pièces, robustesse Prisma | ✅ historique |
| E25 | Correctif timeout sources externes | ✅ historique |
| E26 | Réforme de la procédure de coopération | ✅ |
| Refonte PCB-only P0 → P6 | Snapshot, purge couches pièces, schéma/migration Prisma, couplages admin, navigation, desktop/sync, tests & docs | ✅ |
| Refonte PCB-only P7 | Validation finale et application de la migration sur Neon | ⏳ |

**Baseline :** ESLint 0 · TypeScript 0 · Prettier 0 · Vitest 466/466 · `cargo test` 11/11 · Build CI vert · E2E 4/4 setups.

**Dettes actives :** voir `docs/etat/DETTES.md` (dettes « pièces » devenues obsolètes après la refonte).

**Structure documentaire :** `docs/gouvernance/`, `docs/etat/`, `docs/modeles/`, `docs/sessions/`.

---

## 6. Index documentaire

| Document | Rôle |
|---|---|
| `PROMPT_DE_REPRISE.md` | Point d'entrée pour une nouvelle conversation |
| `AGENTS.md` | Instructions pour les agents de développement |
| `docs/gouvernance/CHARTE.md` | Principes de gouvernance |
| `docs/etat/ETAT_COURANT.md` | État actuel du projet |
| `docs/etat/DETTES.md` | Dettes actives |
| `docs/etat/DECISIONS.md` | Décisions validées |
| `docs/sessions/INDEX.md` | Index des sessions |
| `docs/modeles/MODELE_TACHE.md` | Modèle de tâche |
| `docs/sessions/rapports/SESSION-AAAA-MM-JJ-E<num>.md` | Rapports de session |
| `docs/archive/` | Archives (lecture seule) |
| `docs/architecture.md` | Architecture technique |
| `docs/deployment.md` | Déploiement |
| `docs/3d-format-support.md` | Support des formats 3D |
| `docs/e2e-constraints.md` | Contraintes E2E (Playwright) |
| `docs/migration-drift.md` | Procédure de gestion du drift Prisma |

---

## 7. Licence

[À définir]

## Setup local E2E
1. cp .env.test.example .env.test
2. Remplir les valeurs locales (DB password, ADMIN_PASSWORD, etc.)
3. npm run test:e2e

