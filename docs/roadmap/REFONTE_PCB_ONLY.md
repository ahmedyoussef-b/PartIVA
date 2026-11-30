# Roadmap — Refonte « PCB-only » de PartIVA

**Statut :** proposition, **non implémentée**. À valider avant exécution.
**Date :** 2026-11-30
**Référence :** cartographie exhaustive de la fonctionnalité « pièces » (sous-agent explore, 2026-11-29) et état `master` après F1–F11.

---

## 1. Vision et principes directeurs

PartIVA devient un **studio PCB** : du cahier des charges client à l'export fabrication, avec la vue hybride Tauri pour le placement/routage/DRC. La fonctionnalité « pièces industrielles » (catalogue, recherche multi-sources, reverse-engineering, workspace CAO, véhicules/fitments, matériaux) est **retirée du produit**, avec ses routes, composants, modèles, tests et dépendances.

**Principes non négociables :**

1. **Ne pas casser F1–F11.** Le flux PCB (`Request` → CDC → BOM → netlist → placement → routage → DRC → devis/export) reste vert à chaque phase.
2. **Ne pas réécrire l'historique des migrations.** Toute suppression de schéma se fait par une **nouvelle migration de drop**, après snapshot de la base.
3. **Auth conservée.** Better Auth, rôles, sessions, desktop-builds et KYC restent. Seules deviennent inutiles les branches « pièces » de l'auth applicative.
4. **Pas de suppression de dépendance « au feeling »** : `three`/`@react-three/*` servent la vue 3D PCB ; `exceljs`/`jszip` servent BOM/Gerbers.
5. **Phase = commit vérifiable.** Chaque phase se termine par typecheck, lint, vitest, prettier et build ; PR dédiée.

---

## 2. Périmètre

### 2.1 Ce qui disparaît

| Domaine | Contenu |
|---|---|
| API | `/api/parts/**`, `/api/part-templates/**`, `/api/materials`, `/api/plastiques`, `/api/search/**`, `/api/fit-reports`, `/api/feedback`, `/api/reverse-cao`, `/api/engine/**` |
| Pages admin | `/admin/pieces/**`, `/admin/part-templates/**`, `/admin/materiaux/**`, `/admin/reverse-engineering/**`, `/admin/recherche`, `/admin/machines`, `/admin/usinage/**`, bancs `3d-test*`, `/test/iges-viewer`, `/occt-poc-test` |
| Workspace | `/workspace/**`, `src/components/workspace/**`, `src/components/3d/**` (CAO pièces) |
| Espace client | `/client/pieces-pretes/**`, `/client/creer-piece/**` (sauf `.../pcb`), `/client/dashboard/creer-piece/{page,mecanique}`, `/client/dashboard/notifications` |
| Public | `/(public)/materiaux/**`, `/services`, `/comment-ca-marche`, contenu marketing pièces de la page d'accueil (à réécrire) |
| Moteur IA pièces | `src/core/ai-engine/**`, `use-ai-chat.ts`, `rag-stream.ts`, `query-normalizer.ts`, `smart-router.ts`, `material-recommendation.ts`, `suggestions.ts`, `src/lib/connectors/**` |
| Libs pièces | `data/parts.ts`, `part-versions.ts`, `part-transitions.ts`, `part-embeddings.ts`, `part-completeness.ts`, `materials.ts`, `machines.ts`, `industrial-catalog.ts`, `search*.ts`, `multi-search.ts`, `facets.ts`, `external-signal.ts`, `embedding-models.ts`, `elta.ts`, `tecdoc*.ts`, `traceparts.ts`, `wikidata.ts`, `3dcarparts*.ts`, `reverse-engineering.ts`, `actions/parts.ts`, `part-templates.ts`, `convert-candidate.ts`, `reconstruct-from-cad.ts`, `import-cad.ts`, `machines.ts`, `solutions.ts`, `analyze-request.ts`, `src/lib/occt/**`, `src/lib/scoring*`, `src/schemas/{part,search}.ts` |
| Prisma | ~25 modèles pièces + 8 enums, relations `User` correspondantes, `AuditLog.partVersions` |
| Desktop Rust | `parts.rs`, `materials.rs` (intégraux), commandes `list_parts`/`get_materials`/`get_plastiques` dans `lib.rs`, tables SQLite 0001–0005 et 0006–0008 à purger |
| npm | `manifold-3d`, `opencascade.js` (déjà inutilisés), `occt-import-js`, `auto-parts-db` — **`libcascade` conservé** |
| Assets | `public/wasm/**` (~50 Mo), `public/models/**` (CAO), scripts `sync-occt-assets.mjs`, `generate-test-{step,iges}.mjs`, `occt-*-test.mjs`, `backfill-embeddings.ts`, `seed-auto-parts.ts`, `test-real-sources.ts` |
| OCCT | Suppression de `src/lib/occt/**` **sauf** `import-step.ts` et `tessellate.ts`, importés par `components/pcb/VisualComparisonOverlay.tsx:7-8` |
| Tests | E2E pièces/RE/recherche/connecteurs/3D (~45 fichiers), unitaires `core/ai-engine/**`, `connectors/**`, `utils/pdf-export`, `machine-recommendation` |

### 2.2 Ce qui reste (intégralement)

- Tout `src/app/api/pcb/**` (~50 routes), `src/lib/pcb/**`, `src/components/pcb/**`.
- Bloc Prisma PCB (`schema.prisma:674-949`) : projets, exigences, composants, nets, catégories catalogue, LLM cache/budget/cooldowns, validations wizard.
- Auth : `lib/auth.ts`, `auth-server.ts`, `auth-client.ts`, `auth-admin.ts`, `auth-guard.tsx`, `api/auth/[...all]`, `desktop/src-tauri/src/auth.rs`.
- Upload : `/api/upload*`, `lib/cloudinary.ts`, `@vercel/blob`.
- IA générique : `groq-client.ts`, `providers.ts`, `providers-meta.ts`, `types.ts`, `config.ts`, `cloudflare-embeddings.ts`, `lib/utils/llm-*`.
- Dépendances conservées : `three`, `@react-three/fiber`, `@react-three/drei`, **`libcascade`** (vue comparaison PCB via `lib/occt/import-step` + `tessellate`), `exceljs`, `jszip`, `jspdf`, `cloudinary`, `next-cloudinary`, Better Auth, Prisma, Zod, Zustand, Sonner, Radix, Lucide.
- Composants partagés : `shared/kpi-card`, `shared/filter-bar`, `domain/pipeline-stepper`, `ui/**`, `layout/**`.
- Installateurs desktop et page `/admin/desktop-downloads` (F1–F11 livrés).

---

## 3. Architecture cible

```mermaid
flowchart LR
  Client[Espace client PCB] -->|Demande PCB| Request[(Request)]
  Admin[Admin / PCB Studio] -->|CDC| PcbProject[(PcbProject)]
  Request -->|type=PCB| PcbProject
  PcbProject --> BOM[LLM BOM + netlist]
  BOM --> Placement[Tauri sidecar + pcbnew]
  Placement --> Routing[Freerouting]
  Routing --> DRC[kicad-cli]
  DRC --> Export[Gerbers/BOM/Pos + devis]
  PcbProject -.->|sync| SQLite[(BDD locale Tauri)]
  SQLite -.->|request + component catalog| PcbProject
```

**Décision de compatibilité :** le modèle `Request` et ses champs (`partDescription`, `partFunction`, `photos`, `clientId`, `type`, `status`) sont **conservés tels quels**. On réduit `RequestType` à `PCB`, on purge ses relations `projects`/`attempts`/`cadFiles`/`solutions`, et on relibelle l'UI en « Demande PCB ». Le renommage physique en `PcbRequest.description` est une évolution ultérieure distincte.

---

## 4. Phases

### P0 — Snapshot et garde-fous (préalable)

- Snapshot Neon (`scripts/campaign/snapshot-db.ts`) + export des tables pièces.
- Branche dédiée `refactor/pcb-only` depuis `master`.
- Test de référence enregistré : `npx vitest run` (548/548 au départ), build web, build Tauri.
- **Sortie :** backup daté + branch prête + baseline verte.

### P1 — Purge des couches sans dépendance entrante (faible risque)

- Supprimer API pièces, moteur IA pièces, composants `part-*`, `workspace/**`, `components/3d/**`, connecteurs, libs dédiées.
- Retirer `manifold-3d`, `opencascade.js`, `auto-parts-db` de `package.json` ; `occt-import-js`/`libcascade` après vérification des derniers imports.
- Supprimer les scripts OCCT/embeddings/seed-auto-parts et les assets WASM.
- **Contrôle :** `grep` sur `src/components/pcb/**` et `src/app/api/pcb/**` → 0 référence supprimée.
- **Sortie :** typecheck, lint, vitest, prettier verts ; PR #1.

### P2 — Schéma Prisma et migration de drop (risque élevé)

- Nouvelle migration `xxxx_pcb_only_drop` : drop des tables pièces **dans l'ordre des FK** (`fitment`, `part_image`, `part_version`, `part_specification`, `part_supplier`, `fit_report`, `attachment`, `solution`, `reconstruction_attempt`, `reverse_engineering_step`, `reverse_engineering_project`, `cad_file`, `part`, `vehicle`, `material`, `machine`, `search_candidate`, `scoring_weights`, `search_history`, `candidate_feedback`, `part_template`, `part_category`, `supplier`, `web_search_cache`).
- Purger relations `User`, `AuditLog.partVersions`, enums pièces ; réduire `RequestType` à `PCB`.
- Adapter `prisma/seed.ts` : ne garder que users + cats catalogue PCB.
- `prisma generate`, vérifier `src/generated/prisma`.
- **Sortie :** migration appliquée sur une copie, typecheck + vitest verts ; PR #2.

### P3 — Couplages PCB / auth / admin (risque très élevé)

- `src/lib/actions/requests.ts`, `data/requests.ts`, `utils/request-mappers.ts` : retirer branches PIECE et relations RE ; conserver `partDescription`.
- `app/api/dashboard/{route,kpi/route}.ts` : retirer `prisma.part`, `machines`, KPI moteur ; garder compteurs `Request`, `PcbProject`, `PcbRequirement`.
- `admin/dashboard/page.tsx` : remplacer « Total Pièces / Projets RE » par « Projets PCB / Exigences / DRC_OK » ; CTA « Nouveau cahier PCB » uniquement.
- `api/audit/route.ts` et `admin/audit/page.tsx` : retirer `entityType:'part'`, garder audit PCB.
- `api/pcb/analyze/route.ts:94`, `admin/pcb/**` : **ne rien modifier** (vérification de non-régression).
- Audit des exports auth devenus orphelins (`requireUser` si plus utilisé, `useSession` dans `AssistantZone` supprimé, `auth-guard` conservé pour admin/dashboard).
- **Sortie :** E2E PCB complet vert, typecheck/lint/vitest verts ; PR #3.

### P4 — Navigation, pages publiques, i18n (risque moyen)

- `admin-sidebar.tsx` : ne garder Dashboard, PCB, Paramètres, Téléchargements Desktop, Audit.
- `client-sidebar.tsx` : recréer un nav PCB (créer un cahier, mes demandes).
- `i18n/fr.ts` : supprimer import `Material` et blocs pièces ; conserver `statuses`, `urgencies`, `steps`.
- `admin/parametres/page.tsx` : retirer section Scoring pièces.
- `/(public)/page.tsx` : réécrire le discours en services PCB ; `/services` et `/comment-ca-marche` supprimés ou réécrits ; `/demande` devient « déposer un cahier PCB » (doublon avec `client/dashboard/creer-piece/pcb` à arbitrer).
- **Sortie :** `prettier --check .`, build Next, E2E public/dashboard réécrits ; PR #4.

### P5 — BDD locale Tauri et sync (risque moyen)

- `src/lib/sync/tables.ts` : ne conserver que `request` et `components` (catalogue PCB).
- `api/desktop/sync/pull/route.ts` : supprimer les branches part/vehicle/fitment/material.
- `desktop/src-tauri/src/{parts,materials}.rs` : suppression ; `lib.rs` retirer les commandes correspondantes ; `db.rs`/`sync.rs` adapter ; `types/tauri.d.ts` nettoyer.
- Migrations SQLite : conserver `0006_add_request.sql`, `0007_add_component.sql`, `0008_components_fts.sql` ; fournir une migration de reset pour les tables pièces.
- **Sortie :** `cargo check`, build Tauri, test de sync web→local ; PR #5.

### P6 — Tests et documentation (risque faible)

- Supprimer les E2E pièces listés en §2.1 ; **réécrire** `auth-api.spec.ts`, `protected-pages.spec.ts`, `admin/admin-access.spec.ts`, `user/*`, `public/cookie-guard.spec.ts`, `public-pages.spec.ts`, `admin/dashboard*.spec.ts` pour cibler les routes PCB.
- Conserver tous les E2E `e2e/pcb/**` (~24 fichiers) et les tests unitaires `src/lib/pcb/**`, `src/app/api/pcb/**`, `llm-budget`, `llm-guard`.
- Mettre à jour `README.md`, `docs/architecture.md`, `docs/gouvernance/CHARTE.md`, `docs/etat/{ETAT_COURANT,DETTES,DECISIONS}.md`.
- Marquer `docs/archive/**` comme historique (ne pas supprimer).
- **Sortie :** `npx playwright test`, 0 test orphelin, docs à jour ; PR #6.

### P7 — Validation finale

```bash
npx prisma generate
npm run typecheck
npm run lint
npx vitest run
npx prettier --check .
git diff --check
npm run build
cd desktop && npm run build:desktop
```
+ test E2E complet post-F1–F11 sur un projet propre, et vérification de la page de téléchargement des installateurs.

---

## 5. Tests — décision par fichier

| Catégorie | Action |
|---|---|
| `e2e/pcb/**` | **Conserver intégralement** |
| `e2e/{part-*,fit-reports,search,aggregation,mappings,industrial-catalog,tecdoc*,traceparts,wikidata,3dcarparts,backfill-embeddings,cloudinary-upload,3dcarparts}.spec.ts` | **Supprimer** |
| `e2e/workspace/**`, `e2e/viewer/**`, `e2e/admin/{piece-detail,part-*,completeness,exports,export-pdf,cad-viewer,analyze-workspace,machine-recommendation*,recherche-multi-source,aggregation-api,fapi,scoring-weights,reverse-engineering}.spec.ts` | **Supprimer** |
| `e2e/{auth-api,protected-pages,smoke,api}.spec.ts`, `e2e/admin/{admin-access,admin-dynamic,dashboard,dashboard-kpi,performance}.spec.ts`, `e2e/user/**`, `e2e/public/{public-access,cookie-guard,public-pages}.spec.ts` | **Réécrire** pour les routes PCB |
| `src/core/ai-engine/**/*.test.ts`, `src/lib/connectors/*.test.ts`, `src/lib/utils/{pdf-export,machine-recommendation}.test.ts` | **Supprimer** |
| `src/lib/pcb/**/*.test.ts`, `src/app/api/pcb/**/*.test.ts`, `llm-budget.test.ts`, `llm-guard.test.ts` | **Conserver** |

---

## 6._auth — décision par fichier

| Fichier | Décision |
|---|---|
| `lib/auth.ts`, `auth-server.ts`, `auth-client.ts`, `auth-admin.ts`, `auth-guard.tsx`, `api/auth/[...all]`, `desktop/.../auth.rs` | **Conserver** |
| `lib/auth-server.ts` `requireUser` | Conserver si encore utilisé après P3/P4 ; sinon retirer l'export mort (pas le fichier) |
| `components/workspace/AssistantZone.tsx` (`useSession`) | Supprimé avec le workspace |
| `api/search/history/route.ts`, `api/feedback/route.ts` (`requireUser`) | Supprimés avec la recherche pièces |
| `desktop/.../lib.rs` `get_current_user` | Conservé (auth desktop) |
| `e2e/auth-api`, `protected-pages`, `admin-access`, `user/*`, `cookie-guard` | Réécrits vers `/admin/pcb`, `/client/dashboard`, `/login` |

---

## 7. Risques et mitigations

| ID | Risque | Mitigation |
|---|---|---|
| R1 | Suppression de `Request` ou `partDescription` → casse F1–F11 | P3 : conservés tels quels ; test de non-régression `e2e/pcb/**` à chaque PR |
| R2 | Suppression de `three`/`libcascade`/`exceljs`/`jszip` | Liste blanche §2.2 ; `grep` avant `npm uninstall` (la vue comparaison PCB importe `lib/occt/*` et `libcascade`) |
| R3 | Drop de tables en prod → perte de données | Snapshot P0 ; migration additive ; aucune réécriture d'historique |
| R4 | `PcbProject.requestId` scalaire sans FK → orphelins silencieux | Garder la table `requests` ; audit des `requestId` orphelins avant P2 |
| R5 | Dashboard vidé de ses KPI | Nouveaux KPI PCB définis en P3 |
| R6 | Contrat Tauri `invoke()` cassé | `cargo check` + test de sync en P5 |
| R7 | Docs historiques perdues | `docs/archive/**` marqué obsolète, jamais supprimé |

---

## 8. Définition de « réforme parfaite »

- [ ] Aucune route, page, composant, lib, modèle ou dépendance « pièces » restant (grep de contrôle).
- [ ] `Request` conservé avec `type=PCB` et `partDescription` intact ; flux CDC → BOM → placement → routage → DRC → export vert de bout en bout.
- [ ] Auth intacte (admin, client, desktop), zéro fichier d'auth orphelin.
- [ ] BDD locale Tauri limitée à `request` + catalogue composants PCB ; sync web→locale vérifiée.
- [ ] Suite de tests sans fichier mort : 0 E2E supprimé référencé, 0 test unitaire orphelin.
- [ ] Installateurs desktop régénérés et déployés après la réforme.
- [ ] Documentation d'état mise à jour conformément à `AGENTS.md` §3.

---

## 9. Décisions tranchées (2026-11-30)

| # | Question | Décision | Raison |
|---|---|---|---|
| 1 | `/demande` public | **Conserver et réorienter** en « Déposer un cahier des charges PCB » ; le formulaire connecté `/client/dashboard/creer-piece/pcb` reste pour les utilisateurs authentifiés. Les deux partagent une seule action serveur `createPcbRequest`. | Supprimer le formulaire public ferait perdre la prise de contact ; garder deux implémentations duplicates créerait une dérive. |
| 2 | KPI admin | Remplacer les KPI pièces par six KPI PCB : **projets PCB**, **demandes PCB en attente**, **exigences validées**, **plateaux DRC propre (0 violation)**, **score de routage moyen**, **exports fabrication**. | Couvre tout le cycle F1–F11 sans laisser le dashboard vide. |
| 3 | Données pièces historiques | **Archiver avant suppression** : dump PostgreSQL daté via `scripts/campaign/snapshot-db.ts` (+ `pg_dump` si besoin), conservé hors dépôt, puis drop par migration additive. | Risque R3 : irréversibilité en production. L'archive est un filet de sécurité, pas une donnée active. |
| 4 | `RequestType.PIECE` | **Conserver la valeur** dans l'enum, marquée `@deprecated` dans le code et la doc ; plus aucune création de `PIECE`, et tous les écrans filtrent sur `type: 'PCB'`. | Évite une migration de conversion des lignes existantes et reste compatible avec les anciens `Request`. |
| 5 | Planning | **Exécution par phases avec revue utilisateur** entre chaque (P0 → P1 → … → P7), un commit/PR vérifiable par phase. | R1 (cassure du flux PCB) et R3 (drop en prod) exigent des points de contrôle. |

Ces décisions sont opposables à toutes les phases : toute évolution devra les respecter ou passer par une nouvelle décision explicite.
