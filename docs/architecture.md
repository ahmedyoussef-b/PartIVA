# Architecture — PartIVA PCB Studio

**Date :** 2026-12-01
**Statut :** Refonte PCB-only P0 → P6 mergée ; P7 en attente.

---

## 1. Vue d'ensemble

PartIVA est un **studio PCB B2B** construit sur Next.js 16 (App Router), Prisma 7 et PostgreSQL Neon. Le parcours couvre le cahier des charges jusqu'au dossier de fabrication.

**Cycle fonctionnel :**

1. **Dépôt du cahier des charges** — formulaire public `/demande` ou espace client, action serveur unique `createPcbRequest` (RPO-1).
2. **Compilation des exigences** — `src/lib/pcb/**`, modèle `PcbRequirement`, validation du CDC.
3. **Schematic & netlist** — composants, pins, nets, proposals (`PcbComponent`, `PcbPin`, `PcbNet`).
4. **Placement & routage** — `PcbRoutingAttempt`, score, violations, checkpoints, versions.
5. **Contrôles & exports** — ERC/DRC (`PcbValidation`), BOM, Gerbers, devis JLCPCB.

La fonctionnalité « pièces » a été supprimée : plus de connecteurs catalogue, de scoring multi-sources, de reverse CAO, de parc machines ni de catalogue matériaux.

---

## 2. Stack technique

| Couche | Technologie |
|---|---|
| Frontend | Next.js 16.4, React 19.3, Tailwind 4.3 |
| Backend | Route Handlers Next.js, actions serveur |
| Persistance | Prisma 7.10, PostgreSQL Neon |
| Auth | BetterAuth 1.7.7 |
| Validation | Zod 4.6 |
| Desktop | Tauri 2 (sidecar Next.js), SQLite + SQLx |
| Tests | Vitest (unités), Playwright (E2E), `cargo test` (Rust) |
| Qualité | ESLint 9, TypeScript 5.9, Prettier 3.9 |

---

## 3. Modules

### 3.1 Cœur PCB (`src/lib/pcb/**`)

Parseur de cahier des charges, moteur d'exigences, placement, autoroute, contrôles de conformité et exports. Aucune dépendance vers les anciennes couches pièces.

### 3.2 API PCB (`src/app/api/pcb/**`)

Routes d'analyse, exigences, composants/catalogue, schematic, placement, routage, checkpoints, validations, exports et IPC KiCad. Le diagnostic pré-requis est réservé à Tauri (`403 TAURI_REQUIRED` en web).

### 3.3 Interface (`src/components/pcb/**`, `src/app/admin/pcb/**`)

Studio PCB, cahier des charges, bibliothèque de composants, visualisation 3D (`lib/occt/import-step` + `tessellate`, via `libcascade`), devis et export.

### 3.4 Données (`prisma/schema.prisma`)

Modèles conservés : `User`, `Session`, `Account`, `Verification`, `AuditLog`, `Request`, `DesktopBuild`, `DesktopInstaller`, `PcbProject`, `PcbRequirement`, `PcbComponent`, `PcbPin`, `PcbNet`, `PcbProposal`, `PcbValidation`, `PcbCheckpoint`, `PcbVersion`, `PcbRoutingAttempt`, `ComponentCatalog`, `ComponentPrice`, `PcbRequirementForm/Answer`, `PcbWizardValidation`, modèles LLM.

`RequestType.PIECE` est conservé déprécié pour la lecture des demandes historiques ; aucune création n'utilise cette valeur.

La migration additive `20261201000000_pcb_only_drop` supprime les tables pièces ; l'historique des migrations n'a pas été réécrit.

### 3.5 Desktop (`desktop/src-tauri/**`)

Sidecar Next.js, BDD locale SQLite, commandes Tauri PCB (`search_components`, `get_demandes_file`, sync) et synchronisation web → local limitée à `request` et `components`. La migration `0009_pcb_only_drop.sql` purge le miroir local des tables pièces.

---

## 4. Synchronisation

`src/lib/sync/tables.ts` est la source de vérité du manifeste (`GET /api/desktop/sync/manifest`). Seules `request` et `components` sont synchronisées, en mode incrémental, via `GET /api/desktop/sync/pull`. Le client Rust met à jour `sync_metadata` et reconstruit l'index FTS5 des composants.

---

## 5. Flux de transit web → local (S1–S4)

Neon sert de **bac de transit** ; la BDD SQLite locale (Tauri) est la **source de vérité** des projets PCB complets et de l'audit des composants.

1. Le web dépose les données dans Neon (`Request`, projets PCB, CDC, composants…).
2. Tauri `sync_now` tire les 15 tables via `/api/desktop/sync/*` et les upsert en SQLite de façon transactionnelle.
3. Tauri appelle `/api/desktop/sync/complete` avec les IDs réellement écrits ; seules ces lignes reçoivent `syncedAt`.
4. Un cron Vercel quotidien appelle `/api/desktop/sync/purge-due` (protégé par `CRON_SECRET`) : purge après `SYNC_PURGE_DELAY_HOURS` (24 h), enfants avant parents. Échec de marquage = retry idempotent à la sync suivante.
5. Après compilation du CDC, la commande Tauri `find_similar_projects` interroge l'index FTS5 local et propose les projets existants. En mode web pur, la recherche affiche un message « desktop requis ».

---

## 6. Contrôles avant livraison

`npm run typecheck`, `npm run lint`, `npx vitest run`, `npx prettier --check .`, `git diff --check`, puis CI de la PR. Côté Rust : `cargo check` et `cargo test`. La roadmap et les décisions sont dans `docs/roadmap/REFONTE_PCB_ONLY.md` et `docs/etat/DECISIONS.md` (§16).
