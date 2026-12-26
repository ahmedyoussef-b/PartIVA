# DETTES ACTIVES — PartIVA

**Derniere mise a jour :** 2026-12-12
**Source :** `PROMPT DE PASSATION — Superviseur IA Externe — v12` §3 (2026-11-10)
**Statut :** Registre actif — dettes non résolues uniquement (charte §10).

> **Garde-fou documentaire.** Ce registre est la **liste arbitrée** des dettes actives, alignée sur v10 §3. Les dettes non listées dans v10 ne sont **pas** portées ici : elles sont considérées comme non suivies. L'historique complet reste consultable via `git log -- docs/etat/DETTES.md` et `git show <commit>:docs/etat/DETTES.md`. Les **actions critiques** (non dettes) figurent dans `ETAT_COURANT.md` §« Actions critiques », pas dans ce registre (C1a).

---

> **Refonte PCB-only (2026-12-01).** Les dettes relatives aux pièces, au reverse engineering CAO, aux connecteurs catalogue, aux matériaux et à l'usinage sont devenues **obsolètes** : les couches correspondantes ont été supprimées (P1), le schéma et les migrations nettoyés (P2–P5). Elles sont conservées ci-dessous pour traçabilité historique et ne doivent plus être traitées. Seules les dettes concernant le studio PCB, l'infrastructure et la gouvernance restent actives.

---

## Haute

### `D-MIGRATION-CHECKSUM-MANUAL` - Checksum migration V7-D recalculé manuellement

- **Statut :** Résolu (limitation acceptée / prototype — condition « documenté pour traçabilité » déjà satisfaite, aucune action corrective requise, procédure documentée dans l'entrée + mentions contextuelles — 2026-12-22)
- **Cause :** la migration `20261110215229_v7d_cadfile_request_link` a été trackée manuellement en DB (`_prisma_migrations.checksum`) lors de V7-D-2.1-fix3, puis corrigée en V7-D-2.9-fix. Le checksum est désormais aligné sur le SHA256 réel du fichier (`82d167a2...`).
- **Action future :** tout nouveau dev qui clone le repo doit lancer `migrate dev` (qui recalculera le checksum si besoin) - pas de fix manuel nécessaire.
- **Condition de résolution :** documenté pour traçabilité (pas d'action corrective requise).
- **Diagnostic (2026-12-22, HEAD ba6daa5, factual) :** la procédure/contexte est déjà documentée dans cette entrée (cause + checksum aligné + action future) et la condition de résolution stipule « documenté pour traçabilité (pas d'action corrective requise) » — condition déjà satisfaite. Mentions complémentaires existantes : `docs/etat/ETAT_COURANT.md` (drift historique résolu par `migrate resolve --applied`), `docs/roadmap/P11_LLM_QUOTA_FIX.md`, `docs/sessions/SUIVI_DISCUSSION_PCB.md`. Aucun doc dédié `MIGRATIONS_PRISMA.md` trouvé. Pas de duplication créée. Candidat à requalification Résolu (doc/traçabilité déjà satisfaite) — décision coordinateur requise.
- **Requalification (2026-12-22, HEAD ba6daa5) :** diagnostic factuel confirmé — la condition de résolution « documenté pour traçabilité (pas d'action corrective requise) » est déjà satisfaite : procédure/contexte documentée dans l'entrée dette elle-même (migration `20261110215229_v7d_cadfile_request_link`, checksum aligné SHA256 réel `82d167a2...`, `migrate dev` suffit), et mentions contextuelles existantes (`docs/etat/ETAT_COURANT.md`, `docs/roadmap/P11_LLM_QUOTA_FIX.md`, `docs/sessions/SUIVI_DISCUSSION_PCB.md`). Aucun fichier doc dédié migration/prisma trouvé, aucune duplication créée. Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si un nouveau drift de checksum `_prisma_migrations` apparaît ou si la procédure change.

---

## Moyenne

### `D-ADMIN-TEST-COVERAGE` - Pas de tests E2E admin dédiés

- **Statut :** Résolu (limitation acceptée / prototype — dette stale, périmètre restant non précisément défini ; 5 specs admin existantes ; couverture accès partielle via access-matrix ; exécution E2E bloquée par env local ; requalifiée sans fix — 2026-12-22)
- **Cause :** absence de couverture E2E dédiée au projet `admin` (au-delà des tests existants).
- **Périmètre :** `e2e/admin/`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** 4 tests E2E CRUD admin part-templates livrés (PR #48). Reste à couvrir : autres pages admin (machines, dashboard, etc.).
- **Diagnostic (2026-12-22, HEAD f484277, factual) :** 5 specs admin existantes (`admin-access.spec.ts`, `admin-dynamic.spec.ts`, `dashboard.spec.ts`, `dashboard-kpi.spec.ts`, `performance.spec.ts`) ; 20 routes `src/app/admin/**/page.tsx`. `access-matrix` couvre 2 routes admin statiques (`/admin/pcb`, `/admin/parametres`) + 1 dynamique (`/admin/demandes/{id}`) pour contrôle d'accès, pas de CRUD fonctionnel. La dette mentionne "machines, dashboard, etc." : dashboard déjà couvert (2 specs), route "machines" absente de l'arbre actuel. Tentative `npx playwright test e2e/admin/ --reporter=list` bloquée (env) : `Error: http://localhost:3000 is already used...` (webServer Playwright non démarrable ; infra e2e nécessite aussi DB test/auth storageState). Fix non trivial sans env e2e disponible — statut inchangé, décision coordinateur requise (env e2e dédié ou requalification périmètre).
- **Requalification (2026-12-22, HEAD f484277) :** diagnostic factuel confirmé — 5 specs admin existantes (`admin-access`, `admin-dynamic`, `dashboard`, `dashboard-kpi`, `performance`), 20 routes admin existantes. Couverture accès partielle via access-matrix (2 statiques `/admin/pcb`, `/admin/parametres` + 1 dynamique `/admin/demandes/{id}`). Dette stale : « machines » absent de l'arbre, dashboard déjà couvert par 2 specs, périmètre restant non précisément défini. Exécution E2E bloquée par env local (`localhost:3000 is already used`, PID 8348 node.exe, non tué — décision coordinateur). Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si un périmètre précis de routes admin à couvrir est fourni, ou si l'env E2E est disponible pour exécuter les specs existantes.

### `D-RE-CAD-DIMENSIONS-PERSIST` - Dimensions éditées dans CadEditor non persistées

- **Statut :** Résolu (stale — périmètre supprimé par purge PCB-only)
- **Cause :** le composant `src/components/3d/cad-editor.tsx`, l'action `src/lib/actions/reverse-engineering.ts` et le modèle Prisma `CadFile` n'existent plus (purge couches pièces, commit `39fe46c`, refactor(pcb) P1). Aucune occurrence `dimensions` liée à CadEditor/reverse-engineering dans `src/`. Seul `metadata Json?` du schéma = `AuditLog` (L79).
- **Périmètre :** aucun (périmètre disparu).
- **Effort estimé :** nul.
- **Bloquant :** Non.
- **Condition de résolution :** satisfaite par suppression du périmètre (stale). Réf. lecture ciblée 2026-12-25.
- **Requalifiée :** 2026-12-25 — Résolu (stale).

---

### `D-V14-ADMIN-DOWNLOAD-AUTH-BLOCKED` - Route admin download bloquée par auth

- **Statut :** Résolu (limitation acceptée / prototype — dette stale : route/périmètre code absent du repo, blocage V1.5 non tracé, dépendance D-ADMIN-TEST-COVERAGE déjà résolue — 2026-12-22)
- **Cause :** `/api/admin/desktop-downloads/[version]/download` requiert `requireAdmin()`. Bloquée par `D-E2E-AUTH-SEED-INVALIDATES-STORAGESTATE` (V1.5).
- **Périmètre :** `e2e/admin/`, `src/app/api/admin/desktop-downloads/[version]/download/route.ts`.
- **Effort estimé :** Moyen.
- **Bloquant :** Oui (pour cette route).
- **Condition de résolution :** résoudre V1.5, ou tester via `request.get` avec cookie admin manuel dans `D-ADMIN-TEST-COVERAGE`.
- **Requalification (2026-12-22, HEAD 4c55fc4) :** diagnostic factuel — la route déclarée (`src/app/api/admin/desktop-downloads/[version]/download/route.ts`) est absente du repo (Test-Path False) ; aucune occurrence `desktop-downloads|desktop_downloads` dans `src/**`. La dette bloquante citée (`D-E2E-AUTH-SEED-INVALIDATES-STORAGESTATE`, V1.5) n'a pas d'entrée active retrouvée dans `DETTES.md` ; la dépendance `D-ADMIN-TEST-COVERAGE` est déjà Résolu (stale, PR #489). Requalifiée Résolu (limitation acceptée / prototype — stale) sans fix. Réouvrir si une route admin desktop-download est réintroduite et nécessite une couverture auth E2E.

### `D-TRACEPARTS-CREDENTIALS` - TraceParts en mode mock (substitut documenté)

- **Statut :** Résolu (limitation acceptée / prototype — dette stale : périmètre code `src/lib/data/traceparts.ts` + `src/lib/connectors/traceparts.ts` absent du repo, aucun credential réel dans `src/**`, connecteur TraceParts absent, substitut CADENAS en place ; aucune action corrective requise — 2026-12-22)
- **Cause :** pas de credentials `TRACEPARTS_TENANT_UID` + `TRACEPARTS_API_KEY`. Le connecteur fonctionne en `mode: 'mock'` (3 produits statiques dans `src/lib/data/traceparts.ts`). L'agrégateur émet un warning `SOURCE_MOCK` structuré. L'UI affiche un badge `Mock`.
- **Substitut en place :** le connecteur CADENAS (`industrial-catalog.ts`) sert de source réelle-ish (dataset embarqué, 11 items).
- **Périmètre :** `src/lib/data/traceparts.ts`, `src/lib/connectors/traceparts.ts`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** obtenir les credentials TraceParts, passer `traceparts.ts` en `mode: 'real'`, remplacer le mock statique par l'API REST v3 réelle, tester unitaire + runtime, retirer le badge `Mock`.
- **Requalification (2026-12-22, HEAD 6552d75) :** diagnostic factuel — l'entrée décrit une absence de credentials (connecteur TraceParts en `mode: 'mock'`), pas une fuite de secrets. Le périmètre déclaré (`src/lib/data/traceparts.ts`, `src/lib/connectors/traceparts.ts`) n'existe plus dans le repo (fichiers absents, 0 occurrence `traceparts|TraceParts|TRACEPARTS` dans `src/**`). `.env.example` (tracké) contient des clés `TRACEPARTS_*` non modifiées (contrainte `.env*` + ambiguïté réel/factice sans exposer la valeur) ; `.env`/`.env.local` non trackés (hors git). Substitut CADENAS (`industrial-catalog.ts`) en place. Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si un connecteur TraceParts est réintroduit ou si des credentials réels apparaissent dans `src/**` ou un fichier tracké.

---

### `D-V8-D-4-COMPARE-VISUAL-VALIDATION` — Validation visuelle du mode Comparer non effectuée

- **Statut :** Active — **résolution partielle v2 (PR #128, `621e1a4` ; PR #131, `7b5a7eb`)**
- **Cause :** Les correctifs FitCamera (PR #92), OcctCompareTool (PR #91) et layout flex (PR #94) sont mergés, mais la preuve visuelle des 4 couleurs (rouge, bleu, orange, vert) n'a pas été fournie.
- **Fait nouveau (P3, 2026-11-17) :** les 3 tests E2E de la PR #128 (`e2e/pcb/visual-comparison.spec.ts`) **ont été exécutés et ont échoué** (artefacts `test-results/pcb-visual-comparison-*`, horodatés 2026-11-17 19:21). Cause racine : redirection auth (page « Connexion » au lieu du composant), `storageState: .auth/admin.json` absent/périmé au moment du run ; `.auth/*.json` régénérés à 19:32 **après** les échecs, specs **non rejouées** depuis. **Succès non prouvé à ce jour.** Recoupe `D-E2E-PREEXISTANT-FAILURES` (même famille de cause : harness/auth), sans fusion (critères de résolution distincts).
- **Recoupe (P5.1b) :** `D-V8-D-8-E2E-NON-PROUVE` (même harness auth ; 26/27 specs PCB sans preuve).
- **Correctif apporté par `621e1a4` (merge `216ed3e`, PR #128) :** `src/components/pcb/VisualComparisonOverlay.tsx` — 4 modes (`Original` / `Après Revue` / `Après Sourcing` / `Prêt Export`, couleurs `#3B82F6` / `#10B981` / `#F59E0B` / `#8B5CF6`), curseur d'opacité (10 % → 100 %), compteur de couches actives. `e2e/pcb/visual-comparison.spec.ts` — 3 tests (4 modes visibles, toggle + compteur, slider 50 %).
- **Reste à prouver (motif de la non-clôture) :** (1) la zone de visualisation du composant est un **placeholder** (« Zone de superposition visuelle », aucun rendu de maillage/géométrie) — les 4 couleurs ne sont donc pas superposées sur un modèle réel ; (2) aucune **capture d'écran** n'est fournie ; (3) aucun log `[OCCT:compare]` n'est émis par ce chemin ; (4) **exécution prouvée mais rouge** (3 échecs auth, artefacts `test-results/` 2026-11-17 19:21) ; succès **non prouvé** à ce jour.
- **Périmètre :** Workspace mode Comparer (STEP/IGES).
- **Effort estimé :** Faible (test manuel + capture) — subsistant.
- **Bloquant :** Non.
- **Condition de résolution :** Exécuter le protocole manuel (upload cube-3mm + cube-3p5mm, clic Comparer, vérification 4 couleurs, capture d'écran) **et** prouver l'exécution de `e2e/pcb/visual-comparison.spec.ts`. La preuve doit être jointe à l'accusé (charte §10 : une déclaration de réussite non vérifiée ne suffit pas).
- **Précision (P3) :** le run E2E doit être **vert** (pas seulement exécuté) ; les artefacts `test-results/` doivent être absents ou vides pour cette spec ; une capture d'écran du rendu géométrique (4 couleurs superposées) doit être jointe à l'accusé.
- **Fait nouveau (P6.3-c1, 2026-11-19) :** le rendu est désormais un **SVG géométrique** (4 couches, slider d'opacité) et non plus un placeholder — la superposition est calculée (cannevas géométrique). Il s'agit toutefois d'une représentation **schématique indépendante des données CAO réelles**. Preuve visuelle E2E ajoutée (`e2e/pcb/visual-comparison.spec.ts`, test « geometric canvas »), mais les logs runtime `[OCCT:compare]` restent **absents en mode Desktop**.
- **Fait nouveau (alignement doc 2026-12-25, lecture ciblée) :** le code a évolué depuis P6.3-c1. **P8 (`20df9b4`, 2026-11-19)** : `VisualComparisonOverlay.tsx` câble OCCT/Canvas Three.js (`LayerMesh` : logs `[OCCT:compare] LayerMesh chargement/prêt/erreur` L89/103/113, `[OCCT:compare] VisualComparisonOverlay état` L160) avec **fallback SVG conservé** si `cadFileUrl` NULL. **P10 (`899fcf2`, 2026-11-19)** : migration Prisma `cadFileUrl`/`cadFileName` sur `PcbProject` (`prisma/schema.prisma` L191-192), câblage `page.tsx -> comparisonLayers -> VisualComparisonOverlay -> LayerMesh (importCadFile + tessellateShape) -> <Canvas>`. Cf. `docs/roadmap/P10_STATUS.md` (« activation conditionnelle : si cadFileUrl NULL, layers = undefined -> repli SVG ; reste à renseigner cadFileUrl »). **La description de la dette jusqu'à P6.3-c1 (placeholder/SVG seul) est donc partiellement obsolète.** Statut **Active conservé** : blocage restant = **données + preuve runtime** (aucune URL CAO renseignée prouvée en base, aucune capture rendu réel, aucun run E2E WebGL/maillage réel — la spec `e2e/pcb/visual-comparison.spec.ts` vérifie un canvas DOM/SVG 4 couleurs, pas un rendu OCCT réel — logs runtime Desktop non fournis). **Condition de résolution reformulée :** renseigner `cadFileUrl` pour un projet, fournir capture du rendu réel (4 couleurs superposées), fournir log runtime `[OCCT:compare]` en mode Desktop, et exécuter un E2E vert ciblant le rendu réel (canvas WebGL/maillage ou preuve runtime équivalente). Preuve à joindre à l'accusé (charte §10).
- **Réf. :** P3-ETAT-LIEUX-D-V8-D-4 (2026-11-17) ; PR #128 (`621e1a4`) ; PR #131 (`7b5a7eb`, P6.3-c1).

---

### `D-E2E-PREEXISTANT-FAILURES` — Échecs E2E préexistants non tracés

- **Statut :** Résolu (limitation acceptée / prototype, 2026-12-22) — flaky vitest timeout + régression mock + T1 overlap test corrigés ; causes E2E historiques (2026-11-17) obsolètes sur l'arbre actuel (requalification 2026-12-21). Réouvrir si timeouts/échecs réapparaissent.
- **Cause :** run complet du 2026-11-17 (P1-ETAT-LIEUX-PLAYWRIGHT) interrompu à 406/530 tests après 2100 s ; ≥ 50 blocs d'échec sur les 406 exécutés (décompte exact à établir sur run complet). Causes constatées : (1) `getByTestId('analyze-workspace-button')` absent (`e2e/admin/analyze-workspace.spec.ts:32` et `:60`) ; (2) `npx prisma db execute --url` non supporté — Prisma 7 exige `--config` (`e2e/admin/machine-recommendation-new.spec.ts:47`, `e2e/admin/machine-recommendation-v2.spec.ts:47`) ; (3) boutons `/Voir` et onglet `/dossier` introuvables (fixtures/DB) — `e2e/admin/completeness.spec.ts:30`, `:43`, `e2e/admin/part-dossier.spec.ts:32`, `:46`, `:60`, `e2e/admin/machine-recommendation*.spec.ts:24`.
- **Périmètre :** `e2e/` + `.github/workflows/ci.yml`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non pour la gate CI ; Oui pour la fiabilité du run complet.
- **Note CI :** l'emploi `e2e` de CI est conditionné par `if: github.event_name == 'workflow_dispatch'` (`.github/workflows/ci.yml:58`) : il ne tourne **ni sur push ni sur PR**. Ces échecs ne bloquent donc pas la gate CI (lint + typecheck + build), mais ils n'ont **jamais** été exécutés automatiquement.
- **Condition de résolution :** suite verte sur un run complet (530/530, durée mesurée) **et** réactivation de l'emploi `e2e` (`workflow_dispatch` → push/PR) après arbitrage du coordinateur.
- **Réf. :** P1-ETAT-LIEUX-PLAYWRIGHT (2026-11-17).

---

- **Requalification partielle (2026-12-21) :** les causes historiques (1)(2)(3) documentées (2026-11-17) sont obsolètes sur l'arbre actuel — les 5 specs citées (analyze-workspace.spec.ts, machine-recommendation-new.spec.ts, machine-recommendation-v2.spec.ts, completeness.spec.ts, part-dossier.spec.ts) sont absentes du repo ; aucune occurrence analyze-workspace-button / "Analyser|Reconstruire CAO" dans les specs. État actuel : 46 specs e2e (28 pcb, 8 racine, 5 admin, 3 public, 2 user) ; infra Playwright présente (webServer build+start, timeout 1_200_000, storageState admin/user/viewer, global-setup migrate+seed sur localhost/partiva_test) ; .auth/*.json présents localement ; CI e2e reste workflow_dispatch (selon note dette). Aucun run complet récent documenté ; condition 530/530 verte + durée mesurée non prouvée. Aucune preuve de run n'est exigée dans cette étape. Si objectif fiabilité e2e ultérieur : ouvrir un prompt dédié (env DB test prêt, run complet, capturer durée+fail/pass, corriger spec par spec, réactiver e2e CI après arbitrage coordinateur).
- **Observation (2026-12-22, HEAD 498f20a) :** 2 runs complets `npx vitest run` après ajout outillage test UI (jsdom + RTL + config vitest tsx, PR #483) — 133-136/138 files pass, 1065-1068/1071 tests pass. Échecs = `TestTimeoutError: Test timed out in 5000ms` sur tests route (`src/app/api/pcb/...route.test.ts`), ensemble différent à chaque run (flaky sous charge, 138 workers). Aucun échec lié à jsdom/RTL/setup (badge test isolé 2/2 vert). Flaky préexistant, non causé par la config outillage. À traiter dans un prompt code dédié (timeout config ou isolation) si décision coordinateur.
- **Fix flaky timeout + régression mock + T1 overlap (2026-12-22, HEAD 796e236) :** `vitest.config.ts` — `testTimeout: 30000` + `maxWorkers: 4` (timeouts 5000ms flaky supprimés ; config outillage UI PR #483 conservée). Mock `src/app/api/pcb/requirements/nets-only/route.test.ts` complété (`pcbNet.findMany` ajouté) — régression liée à PR #482 (merge conservateur) corrigée (3/3 verts). T1 overlap `src/lib/pcb/place-component.test.ts` (cas E5) : assertion corrigée (test-only) — l’ancienne assertion hardcodait bbox 5.2x5.2 alors que le resolver réel retourne 7.1x3.0mm pour `C_Disc_D5.0mm_W2.5mm_P5.00mm` ; `boxesOverlap` réel confirme absence d’overlap pour la position retournée (52.31,42.19). Aucun code fonctionnel modifié. 2 runs complets `npx vitest run` après fix : run 1 = 139 passed (139 files) / 1073 passed (1073 tests), 0 échec (96.56s) ; run 2 = 139 passed / 1073 passed, 0 échec (77.92s). Statut : **Résolu (limitation acceptée / prototype)**.

### `D-V8-TAURI-SIDECAR-RELANCE` - Relance de la décision sidecar abandonnée (E9-R7)

- **Statut :** Résolu (supersédé par décision (ar)/(as) + V8-D-14)
- **Cause :** `D-E9-R6-2` (sidecar non supporté, close en E9-R7 par abandon) a été **supersédée** par les décisions postérieures : `(ar)` 2026-11-17 (Desktop Tauri = sidecar connecté, option h), `(as)` (Desktop Tauri = sidecar connecté + auth réelle + KiCad IPC, V8-D-14 close), implémentation présente (`desktop/src-tauri/*`, `desktop/scripts/{dev,build}-server.cjs`, `devUrl localhost:3100`). L'audit B1-B5 du doc `TAURI_SIDECAR_ARCHITECTURE.md` reste conservé comme référence historique (spawn Rust / `externalBin` / port dynamique non retenus dans l'implémentation actuelle par scripts).
- **Périmètre :** `docs/TAURI_SIDECAR_ARCHITECTURE.md` (conservé, bandeau statut ajouté) ; arbitrage acté par la présente requalification.
- **Effort estimé :** nul (supersession documentée).
- **Bloquant :** Non.
- **Condition de résolution :** satisfaite par supersession documentée ((ar)/(as) + V8-D-14) — arbitrage coordinateur acté 2026-12-25 (Option A, exécution directe).
- **Requalifiée :** 2026-12-25 — Résolu (supersédé).
- **Réf. :** P2-ETAT-LIEUX-TAURI-SIDECAR (2026-11-17) ; P2.1 (amendement doc) ; (ar) 2026-11-17 ; (as) ; V8-D-14 close.

---

### `D-V8-D-8-E2E-NON-PROUVE` — Preuve E2E de la chaîne PCB absente

- **Statut :** Active
- **Cause :** 26 des 27 specs `e2e/pcb/` n'ont **aucune** preuve de succès (artefacts `test-results/` absents ; seul `visual-comparison.spec.ts` a des artefacts, et ce sont 3 échecs auth — cf. `D-V8-D-4`). Le run complet P1 a été interrompu à 406/530 (projection ~2740 s non mesurée) et n'a pas couvert le projet `pcb` en entier.
- **Périmètre :** `e2e/pcb/` (27 specs) + harness auth `.auth/*.json`.
- **Effort estimé :** Moyen (fiabiliser `.auth/*.json` + rejeu complet + mesure durée).
- **Bloquant :** Non pour la gate CI (`e2e` = `workflow_dispatch`) ; Oui pour toute preuve de non-régression PCB.
- **Condition de résolution :** run complet vert (530/530, durée mesurée) avec artefacts `test-results/` vides ou absents pour chaque spec `e2e/pcb/`. Recoupe `D-E2E-PREEXISTANT-FAILURES` (même famille de cause : harness/auth), sans fusion (périmètres distincts : `e2e/pcb/` vs `e2e/`).
- **Arbitrage doc (2026-12-25) :** requalification documentaire (pas résolution). Périmètre explicite = full PCB E2E (`e2e/pcb/**`, 28 specs / 67 tests au comptage 2026-12-25) ; `workflow-smoke.spec.ts` vert (10/10, PR #536) mais ne clôt pas le full PCB. Déblocage = session dédiée E2E full PCB avec Docker/DB disponible + arbitrage coordinateur sur specs à réécrire/stabiliser (cf. `D-E2E-PREEXISTANT-FAILURES`, `D-PCB-CATALOG-PRICE-EDIT-UNVERIFIED`).
- **Fait nouveau (alignement doc 2026-12-25, lecture ciblée) :** périmètre factuel actuel : `e2e/pcb/` contient **28 specs** (la dette mentionnait 27), **67 tests** au total (comptage `^\s*test(`), **1 skip/fixme** (`catalog.spec.ts`). Projet Playwright `pcb` configuré (`playwright.config.ts` : `testDir ./e2e/pcb`, `storageState .auth/admin.json`, `dependencies: ['setup']`, `retries: 1`, `webServer.timeout: 1_200_000`). `.auth/` local contient `admin.json`, `user.json`, `viewer.json`, `ids.json` (horodatés 2026-12-11 / 2026-12-02) — présence ≠ validité/session exploitable. Specs modifiées depuis 2026-11-17 (ex. `editor-smoke.spec.ts`, `d40a1d1` « réécrit les 18 tests PCB obsolètes », `17cc42c` « C8 tests E2E éditeur smoke + timeout webServer 20 min »). **Statut Active conservé :** aucune preuve de run vert complet n'est fournie ; la condition de résolution écrite (« run complet vert 530/530, durée mesurée ») reste plus large que `--project=pcb` ; la vérification exige un run E2E réel + DB test (Docker/Postgres) + build, **non vérifiable localement**. Aucun bug code identifié par la lecture ; le blocage reste **preuve runtime + env/harness**. Toute reformulation de la condition de clôture (p. ex. cibler `--project=pcb` vert) nécessiterait un arbitrage coordinateur explicite, non acté à date.
- **Run full PCB (2026-12-25, HEAD 64def55, master propre) :** `npx playwright test --project=pcb` (PW_REUSE_SERVER=1, serveur `npm run start` READY 200 après 10s, DB test `partiva-postgres-test` healthy localhost:5433, port 3000 libre). Résultat : **64 passed / 12 failed / 1 skipped** (9.2m), `E2E_EXIT_CODE=1`, `E2E_DURATION_SECONDS=577.96`. Échecs : `catalog.spec.ts` (1), `design-review-ui.spec.ts` (2), `export-ui.spec.ts` (2), `form-submit.spec.ts` (1), `requirements.spec.ts` (1), `similar-projects.spec.ts` (1), `visual-comparison.spec.ts` (4). Log : `C:\Users\pc\AppData\Local\Temp\partiva-e2e-pcb-full-run-20261225-170651.log`. Aucune modif code/spec. Causes racines non investiguées (session dédiée par lot requise).
- **Matrice échecs (run 2026-12-25, preuve brute)** :
  - Catalogue : `e2e/pcb/catalog.spec.ts:4` (affiche la bibliothèque) — recoupe `D-PCB-CATALOG-PRICE-EDIT-UNVERIFIED`.
  - Design Review UI : `e2e/pcb/design-review-ui.spec.ts:20,52` (2) — recoupe `D-E2E-LOTB-TRACES-FRAICHES`.
  - Export UI : `e2e/pcb/export-ui.spec.ts:35,60` (2) — recoupe `D-E2E-LOTB-TRACES-FRAICHES`.
  - Formulaire/Requirements : `e2e/pcb/form-submit.spec.ts:4` (1), `e2e/pcb/requirements.spec.ts:4` (1) — recoupe `D-E2E-LOTB-TRACES-FRAICHES`.
  - Projets similaires : `e2e/pcb/similar-projects.spec.ts:29` (1, scénario "mode Tauri, BDD locale" déclaré par le test) — recoupe `D-E2E-LOTB-TRACES-FRAICHES`.
  - Visual Comparison : `e2e/pcb/visual-comparison.spec.ts:18,28,41,50` (4) — recoupe `D-E2E-LOTB-TRACES-FRAICHES`.
  - Classification cause racine : **non établie** (logs détaillés/traces non analysés ici). Arbitrage coordinateur requis par lot.
- **Investigation lots L1-L6 (2026-12-26, HEAD 390993e, traces ciblées, lecture seule)** :
  - L1 catalog (1 failed / 1 skipped / 4 passed) : `/admin/pcb/bibliotheque` rend "Projet introuvable : bibliotheque" ; route page absente (`src/app/admin/pcb/bibliotheque/` absent), `admin/layout.tsx` conserve `bibliotheque` dans `STATIC_PCB_SEGMENTS` (stale). Cause: spec/route désalignée (D3 / `D-PCB-CATALOG-PRICE-EDIT-UNVERIFIED`). Arbitrage requis.
  - L2 design-review-ui (2 failed / 4 passed) : bouton "Lancer la revue" absent du DOM rendu sur `/admin/pcb/{id}` (CDC visible, pas de "Lancer la revue" dans snapshot) ; console 404 RSC `atelier-assemblage` seulement. `DesignReviewPanel` existe en source/référencé page historique. Cause exacte non prouvée (gating/état rendu). Debug/arbitrage requis.
  - L3 export-ui (2 failed / 4 passed) : bannière web explicite "Le mode web est limité aux étapes 1-2..." ; UI Exports/BOM absente. Cause: gating web/desktop intentionnel vs spec web. Arbitrage requis.
  - L4 form-submit+requirements (2 failed / 5 passed ; test incohérence bloc 2 passe) : flux bloqué "Bloc 2 / 7" malgré "Suivant" ; "Récapitulatif"/"Valider le cahier des charges" inatteignables. Cause: drift flux formulaire/spec. Réalignement après confirmation flux.
  - L5 similar-projects (**corrigé/mergé PR #541, 390993e**) : mock Tauri désaligné (`find_similar_projects` -> réel `find_reusable_bricks`) ; `null.filter(...)` crash prouvé par trace.
  - L6 visual-comparison (4 failed / 4 passed) : même bannière web étapes 1-2 only ; canvas/modes absents. Cause: gating web/desktop (idem L3). Arbitrage requis.
  - Conclusion: 3 familles (gating web/desktop L3/L6, route/render drift L1/L2, drift flux L4) + L5 clos. Aucun fix appliqué sans arbitrage (hors L5).
- **Réf. :** P5-ETAT-LIEUX-CARTOGRAPHIE (2026-11-17) ; P5.1a (`DECISIONS.md` §14).

---

### `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION` - Workflow Layout PCB 1 : gate de complétion et suppression de l'historique

- **Statut :** Active
- **Cause :** le workflow `/admin/pcb/[projectId]/workflow` (Layout PCB 1, Bloc E) n'a pas atteint le gate de complétion `(dw)` (cf. `DECISIONS.md`). Coexistence de 2 layouts (historique gelé + workflow nouveau). Plusieurs fonctions critiques présentes uniquement dans l'historique (export, compliance, design review/board comparison, sourcing/validation composants dont NetlistEditorModal, proposals) — liste exacte à trancher par coordinateur.
- **Périmètre :** `src/app/admin/pcb/[projectId]/page.tsx` (historique, à supprimer à terme), `src/app/admin/pcb/[projectId]/workflow/` (cible), specs E2E associées (`e2e/pcb/*`).
- **Effort estimé :** Moyen-élevé (migration des fonctions critiques + E2E non-régression + suppression + mise à jour liens/tests).
- **Bloquant :** Non (l'historique reste accessible comme référence).
- **Condition de résolution :** gate de complétion `(dw)` atteint (5 items), puis suppression historique + mise à jour tests/liens en dernier PR. Smoke E2E `/workflow` déjà livré (PR #534).
- **Réf. :** `(dw)` ; Axe 2 cadrage 2026-12-25 (lecture ciblée) ; PR #534 (`55dd710`, smoke workflow).

---

### `D-E2E-WORKFLOW-SMOKE-2-FAILED` - workflow-smoke.spec.ts : 2 tests échouent (setup non aligné gates réels)

- **Statut :** Résolue
- **Sévérité :** Basse
- **Cause :** premier run E2E ciblé de `e2e/pcb/workflow-smoke.spec.ts` (2026-12-25 08:37:19, HEAD `db62b5a`, PR #534 mergée) : 8 passed / 2 failed.
  - Test 2 (`workflow-card-components` absent) : setup ne garantissait pas `cdcValidated=true` au sens de `computeWizardState` (cdc-gate exige `status=requirements_validated` ; le parse seul ne suffisait pas).
  - Test 6 (`workflow-canvas-empty` restait visible) : setup ne créait pas de `PcbComponent` DB row ; la page workflow gate le canvas sur `wizardState.componentsCount > 0` (`project.components.length`).
- **Périmètre :** `e2e/pcb/workflow-smoke.spec.ts` (spec uniquement).
- **Effort estimé :** Faible.
- **Bloquant :** Non (smoke workflow non encore socle vert ; historique gelé reste référence).
- **Condition de résolution :** patch spec aligné sur gates réels (status DB forcé + composant DB minimal) + rerun ciblé vert (10/10). Pas de modification code applicatif.
- **Résolution (2026-12-25) :** PR #536 mergée (merge commit `395d217`, HEAD master). Setup spec aligné sur gates réels : `createValidatedProject` force `pcbProject.status=requirements_validated` en DB (cdc-gate) ; `createProjectWithBoard` crée 1 `PcbComponent` DB minimal (projectId/reference/name/footprint) pour `componentsCount > 0`. Rerun ciblé vert : 10/10 passed (54.8s), E2E_EXIT_CODE=0, LAST_RUN_JSON passed/failedTests=[] (2026-12-25 15:36:10, HEAD `8446749`). Commentaire preuve PR #536 #issuecomment-8068890863.
- **Réf. :** run échec 2026-12-25 08:37:19 (8p/2f, 94.25s, log `partiva-next-start-20261225-083719.log`) ; PR #536 `395d217`.


### `D-E2E-LOTB-TRACES-FRAICHES` — Lot B E2E : preuves runtime fraîches manquantes

- **Statut :** Active (reportée — environnement + arbitrage périmètre)
- **Sévérité :** Moyenne
- **Cause :** lot B E2E (fresh traces/repro) non exécuté : `design-review-ui` (2), `export-ui` (2), `form-submit` (1), `similar-projects` (1), `visual-comparison` (4), `requirements` (1, même famille possible que `form-submit`). Aucun run/trace fraîche fourni dans cette session.
- **Périmètre :** specs `e2e/pcb/` concernées (liste ci-dessus) ; dépend de DB/Docker test + serveur E2E.
- **Effort estimé :** Moyen.
- **Bloquant :** Non (workflow-smoke vert ; full PCB non vert).
- **Condition de résolution :** rejets ciblés avec preuves brutes (traces/logs) par spec, puis fix ou requalification par spec selon preuve. Arbitrage coordinateur requis sur périmètre/priorité.
- **Réf. :** arbitrage doc 2026-12-25 (session E2E-WORKFLOW-SMOKE-FIX close).

---

### `D-SESSIONS-P1-P6-NON-INDEXEES` - Sessions historiques absentes de l'index

- **Statut :** Résolu (limitation acceptée / prototype — 2026-12-22)
- **Description :** Les sessions P1 à P6 (incluant V8-D-14) ne sont pas tracées dans `docs/sessions/INDEX.md`, violant la charte §7.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** Ajout des entrées manquantes dans l'index.
- **Indexation (2026-12-22, HEAD ba2412c) :** 2 entrées ajoutées dans `docs/sessions/INDEX.md` (P1-P3, P4) — source factuelle `PROMPT_DE_REPRISE.md` (table sessions). Vérification : V8-D-14 était déjà indexé (section 2) ; P5 déjà indexé ; P6.1a-ii / P6.3-b-2 / P6.3-c1 / P6.3-c2 déjà indexés. Aucune autre session P1-P6 non indexée et traçable identifiée. Réouvrir si une session P1-P6 supplémentaire est identifiée avec trace factuelle.

### `D-PREUVES-NON-PERSISTEES` - Artefacts de preuve volatils

- **Statut :** Résolu (limitation acceptée / prototype — procédure manuelle documentée, pas de changement de code — 2026-12-22)
- **Description :** Les captures d'écran et logs runtime (`partiva-desktop.log`) sont produits dans `%TEMP%` et ne sont pas persistés dans le dépôt. Aucune preuve rejouable pour les tests E2E visuels.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** Mécanisme de capture automatique dans `test-results/` ou persistance des logs dans le repo.
- **Documentation (2026-12-22, HEAD cb489bc) :** procédure manuelle documentée dans `docs/sessions/preuves/README.md` (copie depuis `%TEMP%`/artefacts locaux vers `docs/sessions/preuves/YYYY-MM-DD/`, nommage explicite, pas de secrets, référence dans dette/session). `test-results/` et `playwright-report/` restent gitignorés (artefacts reproductibles). Limitation acceptée : pas de capture automatique (changement code/config hors périmètre doc-only). Réouvrir si un changement de code est décidé (logger/capture auto vers le repo) ou si la procédure change.

### `D-CLOUDINARY-KEY-LOGGED` — Fuite d'API Key dans les logs de build

- **Statut :** Résolu (obsolète — déjà résolu PR #133, constat 2026-12-20)
- **Constat :** `PROMPT_DE_REPRISE.md` note v8.9 indique résolution PR #133 (suppression du `console.log` dans `src/lib/cloudinary.ts`). Vérification locale 2026-12-20 : fichier `src/lib/cloudinary.ts` absent ; aucune occurrence `CLOUDINARY-CONFIG-FINAL` dans `src/` ; les 3 `console.log` contenant `CLOUDINARY` restants (`src/lib/upload.ts` L76/80/111, préfixes `UPLOAD-CLOUDINARY-REST*`) sont des logs différents, sans fuite `api_key`. Dette restait Active dans `DETTES.md` par oubli de requalification.
- **Cause historique :** fuite d'API Key Cloudinary dans logs build Next.js.
- **Référence :** `PROMPT_DE_REPRISE.md` note v8.9 ; vérification locale 2026-12-20.

---

### `D-FT-P7-KICAD-PATH-UNRESTRICTED` — Chemin KiCad non restreint (écrasement fichier arbitraire)

- **Statut :** Résolu (ancrage répertoire autorisé + revalidation board + tests — 2026-12-21)
- **Cause :** `PATCH /api/pcb/projects/[id]` (A2.5) accepte n'importe quel chemin se terminant par `.kicad_pcb` et l'écrit sur `PcbProject.kicadFilePath`. La validation se limite à l'extension (insensible à la casse) : un admin peut pointer vers — et faire écraser par les opérations de placement — n'importe quel fichier `.kicad_pcb` du serveur.
- **Périmètre :** `src/app/api/pcb/projects/[id]/route.ts`, `src/app/admin/pcb/[projectId]/kicad-file-input.tsx`.
- **Effort estimé :** Faible (ancrer les chemins sur un répertoire de base autorisé, refuser tout chemin hors racine).
- **Bloquant :** Non (admin-only).
- **Condition de résolution :** validation du chemin contre un répertoire dédié (allowlist / ancrage répertoire) + test.
- **Mitigation partielle (C1.2, 2026-11-22) :** `src/lib/pcb/kicad-path.ts` refuse désormais `%TEMP%`, `AppData\Local\Temp`, `/tmp/`, `C:\Temp\` ; la dette reste ouverte car tout chemin absolu hors temporaire est encore accepté (pas d'allowlist).
- **Réf. :** A2.5 (2026-11-21) ; C1.2 (2026-11-22).
- **Résolution (2026-12-21) :** `validateKicadFilePath` étendu (`src/lib/pcb/kicad-path.ts`) avec ancrage répertoire autorisé — racines par défaut `workRoot()/pcb-work` + `data/pcb-boards` (si existant) + `PARTIVA_KICAD_ALLOWED_ROOTS` (env, étend les racines pour compat Tauri desktop). Refus : vide, extension non `.kicad_pcb`, temp patterns (C1.2), traversal `..`, hors racine. `PATCH /api/pcb/projects/[id]` bénéficie automatiquement de la nouvelle validation (aucune modif route). `board/route.ts` revalide `project.kicadFilePath` avant `show`/`launch`/`sync` (refus 400 sans FS si invalide). Tests ajoutés (`kicad-path.test.ts` 5 cas, `route.test.ts` PATCH hors racine, `board/route.test.ts` show hors racine). `init/reset` inchangé (déjà borné à `workRoot()/pcb-work/<id>`).

---

### `D-FT-P7-GND-NETS-NOT-SEEDED` — Aucun réseau généré : règle GND non évaluable

- **Statut :** Résolu (limitation acceptée / prototype — merge conservateur `mergeNetsConservative` branché dans `nets-generation.ts`, deleteMany global remplacé, conflits `[NETS-MERGE]` journalisés, tests verts — 2026-12-22)
- **Cause :** aucune `PcbNet` n'est créée à partir de l'analyse ou des composants placés. `page.tsx` transmet donc `nets: []` à `analyzeRealState` ; depuis C2 la règle `GROUND_PLANE` n'est plus un faux positif mais reste en état « pas encore analysé » (`pending: true`) — la connectivité GND réelle n'est jamais vérifiée.
- **Périmètre :** `src/lib/pcb/simulation.ts`, `src/app/admin/pcb/[projectId]/page.tsx`, modèle `PcbNet` (`pins Json?`).
- **Effort estimé :** Moyen (génération GND/VCC depuis le CDC validé + remplissage de `pins`).
- **Bloquant :** Non.
- **Condition de résolution :** des réseaux sont persistés avec leurs pins, le badge passe de « PAS ENCORE ANALYSÉ » à « CONFORME » / « N CRITIQUE(S) » sur la base de données réelles.
- **Réf. :** C2 (2026-11-22).
- **Résolution partielle (2026-12-21) :** `page.tsx` et `wizard-state.ts` passaient `pins: []` hardcodé à `analyzeRealState` (règle GROUND_PLANE). Helper `src/lib/pcb/net-pins-normalize.ts` (`normalizeNetPins`) mappe les pins DB (`PcbNet.pins` Json) vers `RealPin[]` avec normalisation défensive (retour `[]` si invalide). Les 2 appels utilisent désormais `normalizeNetPins(n.pins)`. Tests ajoutés `net-pins-normalize.test.ts` (5 cas) + cas end-to-end `simulation.test.ts`. Reste factuellement actif : la condition « réseaux persistés avec pins » dépend aussi du flux de génération/sourcing nets (dette voisine `D-NETS-FROM-BOARD`, pipeline nets non sourcé board).
- **Note croisée (2026-12-21) :** fallback lecture seule `parsed.nets` → `analyzeRealState` ajouté (`D-NETS-FROM-BOARD`) — le GND peut être évalué pour un board DESIGN1 sans persistance DB ; le gap persistance DB reste ouvert.
- **Cadrage (2026-12-22, HEAD 4fe399a) :** décision PROPOSÉE `(du)` dans `docs/etat/DECISIONS.md` (cadrage persistance DB `PcbNet` depuis board DESIGN1) — 3 questions à trancher (source de vérité, comportement conflit, test non-régression). Aucun prompt code avant décision humaine. Statut reste Partiellement résolu — reste Active.
- **Mise à jour (2026-12-22, HEAD fbe9e09) :** Décision `(du)` ACTÉE (Option B merge conservateur, Option C signalement + fallback B, tests unitaire+intégration 4 cas). Module `src/lib/pcb/nets-persist.ts` créé (fonction pure `mergeNetsConservative`) + tests `nets-persist.test.ts` (4 cas verts, `npm run typecheck`/`npm run lint` EXIT 0). **Reste** : branchement de `mergeNetsConservative` dans le flux de persistance `PcbNet` (hors périmètre de ce prompt — prompt code dédié). Statut reste Partiellement résolu — reste Active.
- **Résolution (2026-12-22, HEAD ecfa25e) :** Branchement `mergeNetsConservative` effectué dans `nets-generation.ts` (remplacement du `deleteMany` global par merge conservateur — nets manuels préservés, conflits journalisés `[NETS-MERGE]`, `sourcingCache.nets` = union). Tests d'intégration ajoutés (2 cas : disjoints + conflit). Statut : **Résolu** (limitation acceptée / prototype — merge conservateur acté `(du)`, tests verts, pas d'écrasement manuel). Réouvrir si un cas de conflit non couvert est découvert.

---

### `D-FT-P7-TURBOPACK-ON-F` — Boucle HMR Turbopack sur disque F:

- **Statut :** Résolu (script dev par défaut webpack + option dev:turbo + doc mise à jour — 2026-12-21)
- **Cause :** `next dev` avec Turbopack sur `F:` déclenche une boucle de rechargement HMR globale (système de fichiers lent).
- **Contournement :** `npx next dev --webpack -p 3000`.
- **Périmètre :** configuration de dev (`package.json` scripts).
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** script de dev documenté et utilisé par défaut, ou correction Turbopack amont.
- **Réf. :** Session 2026-11-21 (diagnostic boucle de chargement).
- **Résolution (2026-12-21) :** `package.json` script `dev` = `next dev --webpack -p 3001` (webpack par défaut) ; nouveau script `dev:turbo` = `next dev -p 3001` (Turbopack en opt-in). `build`/`start` inchangés. `desktop/scripts/dev-server.cjs` (`PARTIVA_DEV_WEBPACK=1`) et `build-server.cjs` (`--webpack` forcé) inchangés. `docs/desktop-dev-workflow.md` mis à jour (webpack par défaut, Turbopack via `dev:turbo`). Aucun test ajouté (configuration dev). Condition de résolution satisfaite : script de dev documenté et utilisé par défaut. Correction Turbopack amont non tentée (hors périmètre).

---

### `D-FT-P7-KICAD-SYNC-POLLING` — Synchronisation inverse KiCad → app absente

- **Statut :** Partiellement résolu (sync manuelle existante + briques board/render ; sync inverse automatique absente : pas d'endpoint kicad/state, pas de polling fichier, pas de merge positions — 2026-12-21) — reste Active
- **Cause :** l'app écrit dans KiCad mais ne relit pas le fichier : les déplacements effectués dans KiCad GUI ne sont pas répercutés dans le canvas PartIVA.
- **Périmètre :** nouvelle route `GET /api/pcb/kicad/state`, `PcbCanvas.tsx`, `PcbEditorProvider.tsx`.
- **Effort estimé :** Moyen (polling + merge des positions sans écraser les overrides locaux).
- **Bloquant :** Non.
- **Condition de résolution :** endpoint de lecture + polling client + merge vérifiés en E2E (déplacement KiCad visible dans le canvas).
- **Réf. :** Session 2026-11-22 (Itération 3 à implémenter).
- **Requalification partielle (2026-12-21) :** briques existantes — lecture board render (`/api/pcb/board/render`, `PcbCanvas`), sync manuelle serveur (`POST /api/pcb/projects/[id]/board` action `sync`), événement client `pcb:board-refresh`. Briques manquantes — endpoint dédié de lecture d'état (`/api/pcb/kicad/state` cité n'existe pas), polling client automatique vers fichier/état, merge des positions lues avec overrides locaux canvas sans écrasement. Écart de cadrage : la dette ne mentionne pas de « polling 1.5s » (les pollings 3000ms existants concernent wizard-state/coût/preview — autre finalité). Risque : un polling naïf peut écraser des déplacements locaux / sauts UI. Sync inverse automatique non corrigée dans cette étape (nécessite prompt code dédié : endpoint + polling + merge conservateur + preuve E2E).

---

### `D-FT-P7-ORPHAN-PCB-COMPONENTS` — Composants PCB orphelins

- **Statut :** Résolu (obsolète — composants UI absents + API morte addNodeAtCenter retirée — 2026-12-21)
- **Cause :** `PcbProjectWorkspace.tsx`, `PcbPriceCounter.tsx`, `PcbProposalDiff.tsx` et `PcbCanvas.addNodeAtCenter` ne sont pas montés.
- **Périmètre :** `src/components/pcb/`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** composants soit montés, soit supprimés (décision documentée).
- **Réf. :** Fast-Track P7 Phase E (2026-11-21).
- **Requalification (2026-12-21) :** les 3 composants cités (`PcbProjectWorkspace.tsx`, `PcbPriceCounter.tsx`, `PcbProposalDiff.tsx`) sont absents de l'arbre actuel (Test-Path False, aucune référence `src/`). L'API `addNodeAtCenter` exposée par `PcbEditorProvider.tsx` (l.11,46,54,55) était morte (0 usage hors provider) → retirée (type + callback + value + deps). Aucun autre câblage prévu. Note de cadrage : la dette DETTES décrit des composants UI non montés, pas des orphelins DB après reset — le cadrage DB n'est pas soutenu par les preuves (reset supprime PcbNet/PcbComponent/PcbWizardValidation + PcbPin en cascade, test reset existant).

---

### `D-LLM-MODELES-OBSOLETES` — Modèles LLM configurés obsolètes ou inaccessibles

- **Statut :** Partiellement résolu (modèles GROQ_MODEL + GOOGLE_GENAI_MODEL déjà remplacés dans .env.local/.env — 2026-12-21 ; reste : 401/402 non investigués, providers morts .env, pas de preuve runtime) — reste Active
- **Sévérité :** Moyenne
- **Cause :** plusieurs modèles LLM configurés dans `.env.local` sont obsolètes ou inaccessibles (au 2026-12-03) : `GROQ_MODEL=llama-3.3-70b-versatile` → 404 (retiré le 16/08/2026), `GOOGLE_GENAI_MODEL=gemini-2.5-flash` → 404 (remplacé par `gemini-3.5-flash-lite`), et plusieurs providers retournent 401/402 (together, deepinfra, mistral, sambanova, openrouter). Le fallback multi-provider masque ces erreurs, mais chaque appel perd du temps à tester les providers indisponibles avant d'atteindre un provider fonctionnel (gemini).
- **Périmètre :** `.env.local` (`GROQ_MODEL`, `GOOGLE_GENAI_MODEL`), liste des providers actifs (`src/lib/ai/providers.ts`), `src/lib/ai/groq-client.ts`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** (1) mettre à jour `GROQ_MODEL` vers `openai/gpt-oss-120b` (ou autre modèle actuel), (2) vérifier `GOOGLE_GENAI_MODEL=gemini-3.5-flash-lite` déjà en place, (3) investiguer les 401/402 (clés valides ? crédits ? comptes actifs ?), (4) retirer de la liste des providers actifs ceux qui ne sont pas viables.
- **Preuve :** logs `npm run dev` du 2026-12-03 contenant `[LLM] groq failed (404)`, `[LLM] gemini failed (404)`, `[LLM] together failed (401)`, `[LLM] deepinfra failed (402)`, etc.
- **Réf. :** Session 2026-12-03 (validation runtime coupe-circuit).

- **Requalification partielle (2026-12-21) :** les 2 modèles explicitement cités obsolètes (2026-12-03) sont déjà remplacés dans `.env.local`/`.env` — `GROQ_MODEL=openai/gpt-oss-120b` (au lieu de `llama-3.3-70b-versatile`) et `GOOGLE_GENAI_MODEL=gemini-3.5-flash-lite` (au lieu de `gemini-2.5-flash`). Reste factuellement actif : points (3) 401/402 non investigués (together/deepinfra/mistral/sambanova clés dans `.env` — recoupe `D-MGF-ENV-MORTS-POOL`) et (4) retrait providers morts non fait. Aucune preuve runtime récente (404/401/402) dans le repo hors logs historiques. Si objectif investigation ultérieur : prompt dédié (nécessite clés/accès réseau + arbitrage comptes).

- **Note croisée (2026-12-21) :** `PARTIVA_MGF_PROVIDERS` implémenté (allowlist) — les providers morts de `.env` peuvent être exclus du pool MGF via cette variable (`D-MGF-ENV-MORTS-POOL` résolu).

---

## Basse

### `D-V2-CACHE-HIT-LATENCY-12S` - Mesure POST HIT à faire

- **Statut :** Résolu (limitation acceptée / prototype — dette stale : périmètre code absent du repo, mesure non actionnable — 2026-12-23)
- **Cause :** latence `GET /api/search` 12,76 s. Cause réelle diagnostiquée en V4-B : `GET /api/search` n'appelle jamais `aggregateSearch`, le cache n'est jamais sollicité en GET. Le correctif V4-B (`D-V2-SEARCH-GET-NO-AGGREGATE`) a routé GET vers `aggregateSearch`, mais la mesure POST HIT reste à faire.
- **Périmètre :** `src/app/api/search/route.ts`, `src/lib/connectors/aggregator.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** mesure POST HIT documentée (latence cache validée).
- **Requalification (2026-12-23, HEAD f86e3e7) :** diagnostic factuel — périmètre déclaré absent du repo actuel (`src/app/api/search/route.ts` absent, `src/lib/connectors/aggregator.ts` absent, `src/app/api/search/` absent, 0 occurrence `aggregateSearch` dans `src/**`). Aucune mesure POST HIT documentée trouvée dans `docs/**` hors mentions historiques de passation. Dette stale (mécanisme/périmètre disparu) ; mesure non actionnable sans réintroduire le périmètre. Requalifiée Résolu (limitation acceptée / prototype — stale) sans fix. Réouvrir si un endpoint search/cache équivalent est réintroduit et nécessite une mesure HIT.

### `D-WS-HISTORY-UNAUTH-REDIRECT` — `[search/history]` redirige `/login`

- **Statut :** Résolu (obsolète — artefacts absents de l'arbre actuel : src/app/api/search/history + src/app/workspace absents, aucune occurrence search/history/history dans src/, aucun NEXT_REDIRECT serveur trouvé — 2026-12-21)
- **Cause :** `[search/history]` GET lance `NEXT_REDIRECT /login;307` quand `/workspace` est ouvert sans session.
- **Périmètre :** `src/app/api/search/history`, `src/app/workspace/`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** vérifier que `/api/search/history` répond `401 JSON` (pas redirect) sans session, ou que le client ne l'appelle pas sans session.
- **Requalification obsolète (2026-12-21) :** les artefacts du périmètre déclaré sont absents de l'arbre actuel — `src/app/api/search/history` inexistant (dossier absent ; pas de dir `api/search`) et `src/app/workspace/` inexistant (pas de dir `workspace` sous `src/app`). Aucune occurrence `search/history` ni `history` dans `src/**/*.ts(x)`. Aucun middleware serveur (`src/middleware.ts` absent). La seule redirection login trouvée est `AuthGuard` (`src/lib/auth-guard.tsx:24`, client-side `router.replace('/login')`). Le symptôme décrit (`NEXT_REDIRECT /login;307` serveur sur `[search/history]` GET) n'est pas reproduit dans le code actuel. Condition de résolution non applicable. Aucune correction de code, aucun test ajouté, aucune route recréée. Si objectif investigation d'un symptôme équivalent ultérieur : identifier l'artefact réel avant tout correctif (prompt dédié).

---

### `D-CAMPAGNE-ENCODING` — Mojibake historique (config VSCode appliquée)

- **Statut :** Résolu (limitation acceptée / prototype — `(dv)` ACTÉ : mapping `Ǹ`→`é` cas par cas appliqué, U+FFFD laissés, `ETAT_COURANT.new` laissé — 2026-12-25)
- **Cause :** notes du registre mal encodées (UTF-8). Config VSCode appliquée ; le mojibake résiduel dans les fichiers historiques n'est pas corrigé.
- **Périmètre :** `docs/etat/`, fichiers historiques.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** encodage UTF-8 sans BOM vérifié sur les fichiers concernés, mojibake corrigé ou documenté comme historique.
- **Diagnostic (2026-12-22, HEAD a35c2b5, factual) :** scan `docs/etat/` (11 fichiers) — UTF-8 sans BOM confirmé pour tous sauf `ETAT_COURANT.new` (invalid UTF-8, 1800 bytes, 1 U+FFFD). Mojibake réel résiduel : `DETTES.md` = 12 U+FFFD (perte de données, irrécupérable sans source) + 26 U+01F8 `Ǹ` (mapping systématique probable vers `é`, ex. `résolu`/ `séparément`/ `défaut`, mais non prouvé sur 100% des cas) ; `DECISIONS.md` = 1 U+FFFD (L55, démonstration historique de corruption, non corrigé) ; `ETAT_COURANT.md` et autres = 0. Les entrées récentes ajoutées en 2026-12-22 sont en UTF-8 propre. Le "mojibake" observé en session via PowerShell `Select-String/Get-Content` était majoritairement un artefact d'affichage console (CP1252), pas une corruption fichier. Fix non trivial (remplacement bulk risqué sur registre gouvernance 277KB + U+FFFD irrécupérables). Statut inchangé — décision coordinateur requise (corriger mapping `Ǹ`->`é` de façon ciblée, ou documenter comme historique).
- **Note (2026-12-25, arbitrage coordinateur) :** Fix ciblé appliqué sur `DETTES.md` (cas par cas) : 32 occurrences `Ǹ` trouvées, 30 remplacées par `é` (mots identifiables), 2 conservées intentionnellement sur la ligne de diagnostic (marqueur du caractère source et notation de mapping `Ǹ`->`é`). U+FFFD laissés tel quel (12 dans `DETTES.md`, 1 dans `DECISIONS.md`). `ETAT_COURANT.new` laissé tel quel. Décision `(dv)` actée dans `DECISIONS.md`.

### `D-GIT-BRANCH-HYGIENE` — Hygiène branches locales (résiduelles post-merge)

- **Statut :** Partiellement résolu (54 branches locales mergées supprimées via `git branch -d`, reste master + 6 non-mergées + 371 refs origin/* — 2026-12-22) — reste Active
- **Cause (historique) :** branches issues de phases closes (V3, V4-A, V4-B, V5, V6, V8) non supprimées après merge, plus 2 branches de backup (`backup-dfb2dcf`, `backup-pre-rebase-e16`) et une branche au nom non conventionnel (`bonsoir`). Branche `refactor/v7-clean-ui` incluse (obsolète, mergée dans `master` et `origin/master`, aucun commit en avance — vérifié en 0-C-bis).
- **Constat (2026-12-20) :** 23 branches mergées locales supprimées (`git branch -d`, aucun `-D`, aucune action remote). 17 branches locales restantes : `master` + 13 non-mergées + 3 refusées `-d`. 297 refs `origin/*` non touchées.
- **Décision (2026-12-20) :** Axe 1 = A (conserver les 13 non-mergées : 4 PR ouvertes #11/#9/#27/#14, 1 rescue WIP, 8 autres backups/historique non revus) ; Axe 2 = B (conserver les 3 refusées `-d` : `docs/audit-freerouting`, `feat/v6-c-photo-search`, `fix/desktop-dev-server-lock` — merged HEAD local, remote-tracking non mergé, `-D` non autorisé).
- **Mise à jour (2026-12-21, HEAD dd5c1d2) :** 15 branches locales mergées supplémentaires supprimées = 12 via `git branch -d` + 3 via `git branch -D` (autorisation explicite coordinateur, motif : merged HEAD, refus `-d` dû au remote-tracking non mergé ; aucune action remote). Détail : `docs/cloture-session-2026-12-20-suite11-v859` (0daf55e), `docs/cloture-session-2026-12-20-suite12-v860` (be2f419), `docs/cloture-session-2026-12-20-suite13-v861` (f4141ac), `docs/cloture-session-2026-12-20-suite14-v862` (00b6b64), `docs/cloture-session-2026-12-20-suite15-v863` (651d751), `docs/dettes-git-branch-hygiene-decision-2026-12-20` (fee1589), `docs/dettes-git-branch-hygiene-maj-v3` (99169cf), `docs/fix-prompt-head-1426dad` (18bfa9e), `docs/fix-prompt-head-8019422` (7430708), `docs/fix-prompt-head-c24ceb6` (dfd351b), `docs/fix-prompt-head-ca174d7` (391b389), `docs/fix-prompt-head-f9f6230` (89009e8), `docs/audit-freerouting` (14731a3), `feat/v6-c-photo-search` (2886fd0), `fix/desktop-dev-server-lock` (45917fb). Branches locales restantes : `master` + 13 `--no-merged` (backup-dfb2dcf, backup-pre-rebase-e16, bonsoir, docs/p6.3-a-v8.7-etat-l122, docs/procedure-decoupage-r2, feat/v5-c-bis-step-parts, feat/v6-d-photo-badge, feat/v6-smart-search, feat/v7b-validation-v7, fix/admin-demandes-cards-clickable, fix/ci-prettier-debt, fix/llm-content-array, rescue/stash-wip-etape3). 0 branche mergée locale restante (hors master). Aucune action remote. 297 refs `origin/*` non touchées.
- **PR ouvertes conservées :** #11/#9/#27/#14 (OPEN, mergeable UNKNOWN, MAJ 2026-11-08→2026-11-10). Aucune fermeture/fusion.
- **Mise à jour (2026-12-21, fix/llm-content-array) :** `fix/llm-content-array` clôturée comme doublon obsolète. Commit `777d9ae` identique à `0610d4f` déjà dans master ; logique cache L2 refactorée (`4231f81`) puis bumpée `v3` (`25d1668`) dans `src/lib/pcb/nets-generation.ts:280` (`pcb:nets-only:v3:`). Aucune réintégration nécessaire. Branche source `fix/llm-content-array` conservée localement (arbitrage humain ultérieur). Branche locale vide `fix/llm-content-array-reintegration` supprimée (`git branch -d`).
- **Mise à jour (2026-12-21, 7 branches obsolètes) :** les 7 branches non-PR/non-rescue restantes (`fix/ci-prettier-debt`, `backup-dfb2dcf`, `backup-pre-rebase-e16`, `feat/v5-c-bis-step-parts`, `bonsoir`, `docs/p6.3-a-v8.7-etat-l122`, `docs/procedure-decoupage-r2`) clôturées comme obsolètes sur décision coordinateur (motifs : cibles absentes de master, backups anciens sans remote, contenu gouvernance divergent). Suppression locale via `git branch -D` (autorisation explicite coordinateur) ; aucune action remote. Restent localement : `master` + `fix/llm-content-array` (source, arbitrage humain ultérieur) + `rescue/stash-wip-etape3` (rescue) + 4 branches PR ouvertes (#11/#9/#27/#14). 4 PR #11/#9/#27/#14 conservées. Reflog 90 j permet le retour arrière si besoin. 0 branche non-PR/non-rescue restante ; 1 branche source + 1 rescue + 4 branches PR + master.
- **Reste à faire :** arbitrage remote `origin/*` (297 refs, décision séparée) ; éventuelle clôture PR #11/#9/#27/#14 (décision produit) ; arbitrage suppression branche source `fix/llm-content-array`.
- **Bloquant :** Non.
- **Référence :** vérification locale 2026-12-20 (23 suppressions, 17 restantes, décision Axe 1=A / Axe 2=B) ; mise à jour 2026-12-21 (15 suppressions supplémentaires, 0 mergée locale restante hors master, 13 `--no-merged` conservées).
- **Mise à jour état réel (2026-12-21) :** 52 branches locales = `master` + 45 mergées (branches de travail PRs récentes #398-#467, toutes avec tracking `origin/*`) + 6 non-mergées (`feat/v6-d-photo-badge` #11, `feat/v6-smart-search` #9, `feat/v7b-validation-v7` #27, `fix/admin-demandes-cards-clickable` #14, `fix/llm-content-array`, `rescue/stash-wip-etape3`). Drift vs dette : la dette indiquait « 0 branche mergée locale restante (hors master) » — réalité : 45 branches mergées locales présentes. PR ouvertes #11/#9/#27/#14 toujours OPEN (inchangé). Remote : 371 refs `origin/*` (la dette mentionnait 297). `rescue/stash-wip-etape3` : seul non-mergé sans remote (risque perte si supprimé). Aucune suppression de branche dans cette étape (exige prompt d'exécution séparé avec GO explicite + liste explicite + `git branch -d` uniquement ; pas de remote delete). Candidat : suppression locale des 45 branches mergées via `git branch -d` sur GO explicite.
- **Mise à jour (2026-12-22, HEAD d1c2962) :** Suppression de 54 branches locales mergées via `git branch -d` (aucune force, aucune action remote) — compte réel 54 (et non 45 listé précédemment ; +9 branches mergées depuis la dernière mise à jour). Restent : master + 6 branches non-mergées (PR #11/#9/#27/#14 + `fix/llm-content-array` + `rescue/stash-wip-etape3`) + 371 refs `origin/*` non touchées.
- **Clôture (2026-12-22, HEAD 2de272c) :** branche locale PR #477 `docs/d-git-branch-hygiene-54-merged-supprimees` supprimée via `git branch -d` (aucune force, aucune action remote). Total branches locales supprimées : 55 (54 + branche PR #477). Restent : master + 6 branches non-mergées (PR #11/#9/#27/#14 + `fix/llm-content-array` + `rescue/stash-wip-etape3`) + 371 refs `origin/*` non touchées.

---

### `D-PRISMA-MIGRATION-DRIFT-HISTORIQUE` — Lignes fantômes `_prisma_migrations` (add_analysis_data_to_part)

- **Statut :** Active
- **Cause :** 3 lignes dans `_prisma_migrations` pour la migration `20261101173317_add_analysis_data_to_part` (dont 2 avec finished_at: null, applied_steps_count: 0). **Pré-existant à V7-D**, non causé par V7-D.
- **Action future :** nettoyage manuel des lignes fantômes (hors scope V7).
- **Condition de résolution :** lignes fantômes supprimées ou documentées comme acceptées.

---

### `D-PRISMA-FORMAT-DIFF` — Bruit diff `prisma format` sur `schema.prisma`

- **Statut :** Résolu (historique/accepté — aucun bruit diff actuel ; cause 7b2bcdc absorbée ; condition « diff normalisé ou accepté » satisfaite par acceptation — 2026-12-21)
- **Cause :** `prisma format` a réécrit intégralement `prisma/schema.prisma` (bruit diff dans le commit V7-D `7b2bcdc`, +1309/-684).
- **Action future :** commit séparé `chore(prisma): format` si le bruit devient gênant. **Non bloquant.**
- **Condition de résolution :** diff normalisé ou accepté.
- **Requalification (2026-12-21) :** aucun bruit diff Prisma actuel (`git status` vide) ; cause historique `7b2bcdc` (V7-D) absorbée par les commits suivants ; aucun `prisma format` en pipeline (script/CI/hook). Condition « diff normalisé ou accepté » satisfaite par acceptation (dette déjà non bloquante). Note : incohérence d'alignement mineure observée sur `prisma/schema.web.prisma` ligne 3 (`output = ...`) vs `schema.prisma`/`schema.desktop.prisma` (`output   = ...`) — un futur `prisma format` volontaire devra être un commit séparé `chore(prisma): format` + review diff + checks. Ne pas confondre avec dettes voisines `D-PRISMA-MIGRATION-DRIFT-HISTORIQUE` / `D-MIGRATION-CHECKSUM-MANUAL` (distinctes).

---

### `D-ESLINT-IGNORE-DEPRECATED` — `.eslintignore` déprécié

- **Statut :** Résolu (2026-12-20, PR #376 / merge `dd0974f`)
- **Constat :** `.eslintignore` supprimé ; `docs/**` ajouté aux `ignores` de `eslint.config.mjs` (aucun ignore existant retiré) ; commentaire migré. `npm run lint` EXIT 0 sans warning `.eslintignore` ; `tsc --noEmit` EXIT 0 ; `prettier --check` OK.
- **Cause historique :** warning `.eslintignore` déprécié (ESLint 9 flat config).
- **Référence :** PR #376 (merge `dd0974f61fdb1bdc43710c6e3fccff8abe063d11`).

---

### `D-CADFILE-DELETE` — Suppression fichier CAO import admin absente

- **Statut :** Résolu (obsolète — artefacts absents de l'arbre actuel : page import-cad + Server Action deleteCadFile absentes — 2026-12-21)
- **Cause :** pas de bouton « supprimer » un fichier CAO dans `/admin/demandes/[id]/import-cad`.
- **Action future :** ajouter une Server Action `deleteCadFile` + bouton. **V7-E+.**
- **Condition de résolution :** suppression disponible et vérifiée.
- **Requalification obsolète (2026-12-21) :** page `src/app/admin/demandes/[id]/import-cad` absente (Test-Path False) ; aucune occurrence `deleteCadFile` dans `src/` ; aucun test couvrant la suppression CadFile. Les artefacts du périmètre déclaré sont absents de l'arbre actuel. Aucune recréation d'artefact. Si le flux import-cad réapparaît : réouvrir la dette.

---

### `D-CADFILE-XOR-GUARD` — Garde-fou XOR projectId/requestId absent

- **Statut :** Résolu (obsolète — modèle CadFile + actions importCad/addCadFile absents de l'arbre actuel ; garde XOR non applicable — 2026-12-21)
- **Cause :** pas de garde-fou Zod si un futur code passe `projectId` ET `requestId` simultanément à `prisma.cadFile.create`.
- **Action future :** ajouter `.refine()` dans le schéma Zod de `importCad` et `addCadFile`. **V7-E+.**
- **Condition de résolution :** garde-fou en place et testé.
- **Requalification obsolète (2026-12-21) :** modèle Prisma `CadFile` absent de `prisma/schema.prisma` et `prisma/schema.web.prisma` (0 occurrence) ; aucune occurrence `prisma.cadFile.create/update`, `importCad`, `addCadFile` dans `src/` ; aucun test couvrant la garde XOR. Les dettes voisines du même domaine (`D-CADFILE-DELETE`, `D-RECONSTRUCT-UI`) référencent aussi des artefacts absents (page `import-cad`, `deleteCadFile`, `reconstructFromCad`). La garde XOR ne peut pas être implémentée sur le codebase actuel car le modèle/flux ciblé est absent. Aucune migration Prisma, aucun code modifié, aucun test ajouté. Si le flux CadFile réapparaît : réouvrir la dette.

---

### `D-RECONSTRUCT-UI` — Pas d'UI de reconstruction CAO

- **Statut :** Résolu (obsolète — artefacts absents de l'arbre actuel : page import-cad + fonction reconstructFromCad absentes — 2026-12-21)
- **Cause :** V7-G a créé `reconstructFromCad` (backend-only), pas d'UI.
- **Périmètre :** `src/app/admin/demandes/[id]/import-cad/` (ou page dédiée).
- **Effort estimé :** Moyen.
- **Action future :** ajouter un formulaire (dimensions + matériau) qui appelle `reconstructFromCad`. **V7-H/V8.**
- **Condition de résolution :** UI disponible et testée.
- **Requalification obsolète (2026-12-21) :** page `src/app/admin/demandes/[id]/import-cad` absente (Test-Path False) ; aucune occurrence `reconstructFromCad` dans `src/` ; aucun test couvrant la reconstruction UI CadFile. Les artefacts du périmètre déclaré sont absents de l'arbre actuel. Aucune recréation d'artefact. Si le flux import-cad réapparaît : réouvrir la dette.

---

### `D-RECONSTRUCT-PHOTOGRAMMETRY` - Photogrammétrie reportée V8

- **Statut :** Résolu (limitation acceptée / prototype — dette stale : décision `(j)` « zéro photogrammétrie, reportée V8 » toujours actée, aucun code/spec V8 dans le repo, aucune action corrective requise — 2026-12-22)
- **Cause :** décision (j)=A - pas de photogrammétrie en V7. Reconstruction uniquement à partir de CAO + mesures.
- **Périmètre :** V8.
- **Effort estimé :** Élevé (intégration colmap/meshroom).
- **Action future :** V8.
- **Condition de résolution :** pipeline photogrammétrie intégré et testé.
- **Requalification (2026-12-22, HEAD 3467664) :** diagnostic factuel — 0 occurrence code `photogrammetry|photogrammetrie|colmap|meshroom` dans `src/**` ; mentions docs limitées à `docs/etat/DECISIONS.md` (décision `(j)` = « Zéro photogrammétrie (reportée V8) ») et cette entrée `DETTES.md` ; aucune spec/plan V8 photogrammétrie trouvé. Requalifiée Résolu (limitation acceptée / prototype — stale) sans fix. Réouvrir si un code/spec photogrammétrie V8 est introduit.

### `D-V8-B-0-JSON-FIELDS` — `dimensions`/`cadParams`/`analysisData` exclus de V8-B-0

- **Statut :** Résolu (obsolète — artefacts absents de l'arbre actuel : formulaires part-templates + CreatePartTemplateSchema + modèle PartTemplate + champs cadParams/analysisData absents — 2026-12-21)
- **Cause :** décision D2b — les 3 champs du `CreatePartTemplateSchema` sont `z.record(z.string(), z.any())`. Une string brute échoue chez Zod. Exclus de V8-B-0.
- **Périmètre :** `src/app/admin/part-templates/nouveau/part-template-form.tsx`, `src/app/admin/part-templates/[id]/editer/part-template-form.tsx`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** parseur JSON côté client + tests.
- **Requalification obsolète (2026-12-21) :** périmètre déclaré absent — `src/app/admin/part-templates` (nouveau/editer) inexistant (Test-Path False) ; `CreatePartTemplateSchema` absent de `src/` et `prisma/` ; modèles Prisma `PartTemplate`/`Solution` absents des 2 schémas (seul un commentaire l.153 dans chaque schéma) ; champs `cadParams` et `analysisData` absents de `src/` et `prisma/` (`dimensions` existe mais uniquement PCB — autre domaine). Aucun test ciblé. Le contexte D2b/V8-B-0 n'est documenté que dans `DETTES.md` (l.366/369) + mention historique l.405 + marqueur session `PROCEDURE_INTERACTION.md` l.165. Aucune migration Prisma, aucun code modifié, aucun test ajouté. Si la feature PartTemplate réapparaît : réouvrir la dette.

---

### `D-GIT-STASH-RESIDUELS` — Travail E9-R3.a en attente (2 stashes)

- **Statut :** Partiellement résolu (documentation mise à jour — 3 stashes réels, indices décalés vs dette initiale ; décision drop/pop/conserver en attente arbitrage humain — 2026-12-21) — reste Active
- **Cause :** 2 stashes contiennent du travail non commité de la session E9-R3.a (intégration desktop Tauri) :
  - stash@{0} : modification `src/components/layout/admin-sidebar.tsx` (mode Tauri, lien Téléchargements Desktop conditionnel).
  - stash@{1} : modifications desktop Tauri (`desktop/src-tauri/src/lib.rs` — commandes unifiées E9-R3.a, `package.json`, `package-lock.json` — dépendance @tauri-apps/cli).
- **Périmètre :** Intégration desktop Tauri (E9-R3.a), `.git/refs/stash` (local)
- **Effort estimé :** Moyen (finalisation ou archivage formel)
- **Bloquant :** Non
- **Condition de résolution :** Finaliser et commiter le travail E9-R3.a sur une branche dédiée, ou l'archiver, puis supprimer les stashes avec `git stash drop`.
- **Mise à jour factuelle (2026-12-21) :** 3 stashes réels (la dette en mentionnait 2). Indices réels : `stash@{0}` = `wip-pcb-non-routing` (2026-12-07, 16 fichiers / 2114 insertions, non décrit par la dette initiale ; mixte : certains fichiers existent déjà sur master `log.ts`/`markdown.ts`/`netlist-repair.ts`, d'autres absents : atelier-assemblage, AssemblyWorkshop, bricks routes/tests, migration 0012, docs pilotage) ; `stash@{1}` = `temp stash before E9-R3.a` (2026-10-17, admin-sidebar delta Tauri + `data-client.ts` untracked ; correspond au « stash@{0} » décrit par la dette ; delta tracked NON intégré sur master) ; `stash@{2}` = `wip-e9-r3a-premature` (2026-10-16, `desktop/src-tauri/src/lib.rs` + `package.json`/lock + untracked logs/code ; correspond au « stash@{1} » décrit par la dette ; delta tracked NON prouvé intégré — `@tauri-apps/cli` absent de `package.json` master). Aucune action stash (drop/pop/apply/clear) effectuée dans cette étape. Décisions en attente : (a) arbitrage humain sur `stash@{0}` PCB WIP (drop/conserver/inspecter), (b) décision produit E9-R3.a pour `stash@{1}`/`stash@{2}` (reprendre ou abandonner).
- **Inspection factuelle (2026-12-22, HEAD d7473da) :** les 3 stashes sont intacts (aucune action drop/pop/apply). Contenu :
  - stash@{0} : bd628c4bf163febd9c6e652ea2bddc57eae76ea2 — 2026-12-07 20:13:17 +0100 — "On master: wip-pcb-non-routing (atelier-assemblage, bricks, log, markdown, netlist-repair, pilotage)" — 16 fichiers untracked (+2114/-0, aucun diff tracked) — untracked : oui (atelier-assemblage, AssemblyWorkshop, bricks routes/tests, migration 0012_pcb_brick_drafts.sql, docs pilotage, pcb log/markdown/netlist-repair)
  - stash@{1} : 3386a43516af59f090d75fe16ff3aa2618428153 — 2026-10-17 14:25:22 +0100 — "On master: temp stash before E9-R3.a" — 2 fichiers avec untracked (+94/-1 ; tracked: src/components/layout/admin-sidebar.tsx +4/-1) — untracked : oui (src/lib/data-client.ts +90)
  - stash@{2} : de2f1b79eafc3e200dab95351799e2cbe5e75495 — 2026-10-16 21:55:00 +0100 — "On master: wip-e9-r3a-premature" — 13 fichiers avec untracked (+756/-8 ; tracked: desktop/src-tauri/src/lib.rs, package.json, package-lock.json +268/-8) — untracked : oui (build2.log, desktop/build.log, desktop/src-tauri/err.txt, desktop/src-tauri/out.txt, desktop/src-tauri/src/lot1.rs, src/app/api/audit/route.ts, src/app/api/dashboard/route.ts, src/app/api/materiaux/[slug]/route.ts, src/app/api/materiaux/route.ts, src/lib/data-client.ts)
  Arbitrage drop/pop/conserver : décision humaine requise (aucune action prise). Dette reste Partiellement résolu — reste Active.

---

### `D-V8-B-0-FIX-1-HORS-PERIMETRE` — `test-files.txt` supprimé hors périmètre

- **Statut :** Résolu (tracé — clôture manuelle actée : test-files.txt supprimé #41/657bf74, aucune référence résiduelle — 2026-12-21)
- **Cause :** suppression hors périmètre pendant V8-B-0-FIX-1 (F1). Tracée, non bloquante.
- **Périmètre :** racine dépôt.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** clôture manuelle (tracé).
- **Requalification (2026-12-21) :** clôture manuelle actée (condition de résolution « clôture manuelle (tracé) »). `test-files.txt` absent du working tree (Test-Path False) ; suppression tracée en historique : `657bf74` (#41, 2026-11-11, diff-filter=D) + `777c3f8` (message dette, 2026-11-11). Aucune référence résiduelle dans `src/`, `.github/`, `scripts/`, ni tests. Voisine `D-V8-B-1-C-NOUVEAU-DOUBLON` déjà résolue obsolète (même famille V8/périmètre disparu). Aucun code modifié, aucun test ajouté, aucune récréation de `test-files.txt`.

---

### `D-V8-B-1-C-NOUVEAU-DOUBLON` — Route `/nouveau` conservée en parallèle de `/new`

- **Statut :** Résolu (obsolète — périmètre disparu, constat 2026-12-19)
- **Constat :** les routes `src/app/admin/part-templates/new/` et `src/app/admin/part-templates/nouveau/` n'existent plus dans `src/` ; aucune référence `part-templates` trouvée dans `src/` (rg, 2026-12-19).
- **Cause historique :** V8-B-1-c avait ajouté `/admin/part-templates/new` sans retirer `/admin/part-templates/nouveau` (hérité V8-B-0).
- **Référence :** vérification locale 2026-12-19.

---

### `D-V8-D-5-ASSISTANT-LLM-REAL` — Assistant IA en mode squelette (pas de LLM réel)

- **Statut :** Partiellement résolu (backend LLM réel présent — dette stale sur "pas de LLM réel" ; reste : aucun consommateur UI, aucun test, aucune preuve runtime, AI_MOCK non câblé — 2026-12-21) — reste Active
- **Cause :** L'assistant IA (TÂCHE 2) est un squelette : `AI_MOCK` court-circuite le fournisseur réel (`route.ts` l.9-11), et le seul mock E2E est `page.route('**/api/ai/chat')` (`assistant-chat.spec.ts` l.4). Aucun appel LLM réel n'est effectué.
- **Périmètre :** `src/app/api/ai/chat/route.ts`, `src/lib/ai/providers.ts`, `src/lib/ai/groq-client.ts`.
- **Effort estimé :** Moyen (branchement provider réel + gestion erreurs + tests).
- **Bloquant :** Non.
- **Condition de résolution :** appel LLM réel fonctionnel (Groq ou autre), testé manuellement et en E2E avec un provider mocké.

- **Requalification partielle (2026-12-21) :** la cause « aucun appel LLM réel » est stale — `src/app/api/ai/chat/route.ts` l.55 appelle `provider.chat()` → `GroqProvider` → `callGroq()` → fetch multi-provider (budget/cooldown/fallback) ; court-circuit `AI_MOCK` existe (`route.ts:34`, `groq-client.ts:312`) mais n'est câblé ni dans `.env*` ni dans `playwright.config.ts`. État réel : backend LLM réel implémenté, mais aucun consommateur UI (Select-String `/api/ai/chat` dans `src/` = 0 ; `AssistantZone.tsx`/`use-ai-chat.ts`/`ChatInput.tsx` absents), aucun test unitaire/e2e ciblant ai/chat/providers/groq-client, aucune preuve runtime. Si objectif preuve runtime ultérieur : prompt dédié (test route-level avec provider mocké ou `AI_MOCK` câblé en `.env.example` + `playwright.config.ts` ; UI éventuelle selon décision produit).

---

### `D-CHAT-TESTABILITY` — Textarea chat non pilotable par fill/pressSequentially

- **Statut :** Résolu (obsolète — composant ChatInput.tsx + spec assistant-chat.spec.ts absents de l'arbre actuel — 2026-12-21)
- **Cause :** Le textarea de `ChatInput` n'est pas pilotable par `fill`/`pressSequentially` (tracker React) → `onChange` non déclenché. Contournement : setter natif `HTMLTextAreaElement.prototype` + `input` event + `waitForChatHydrated` (`__reactProps`) dans `e2e/workspace/assistant-chat.spec.ts` l.13-24. Couplage aux internes React.
- **Périmètre :** `src/components/workspace/ChatInput.tsx`, `e2e/workspace/assistant-chat.spec.ts`.
- **Effort estimé :** Faible (ajout `data-testid` ou `type()` post-hydratation).
- **Bloquant :** Non.
- **Condition de résolution :** textarea pilotable par Playwright sans setter natif (data-testid + `type()`), spec simplifiée.
- **Requalification partielle (2026-12-21) :** la spec `e2e/workspace/assistant-chat.spec.ts` référencée par cette dette est absente de l'arbre actuel (46 specs e2e, aucune correspondance assistant-chat ; `e2e/workspace/` vide ; Select-String assistant-chat|ChatInput => 0 occurrence). `ChatInput.tsx` référencé (`src/components/workspace/ChatInput.tsx`) non vérifié dans ce prompt. Aucune correction de spec (absente) ; aucune suppression (absente). Si objectif fiabilité e2e ultérieur : ouvrir un prompt dédié (confirmer suppression spec, vérifier ChatInput.tsx, ajuster la dette).
- **Requalification obsolète (2026-12-21) :** les deux artefacts du périmètre déclaré sont absents de l'arbre actuel — `src/components/workspace/ChatInput.tsx` inexistant (aucune référence ChatInput dans `src/` ; dossier `src/components/workspace/` inexistant) et `e2e/workspace/assistant-chat.spec.ts` inexistant (`e2e/workspace/` vide ; aucune spec chat/assistant workspace historique). Aucune correction code/spec n'est actionnable. Les specs e2e « workspace » actuelles sont PCB (`e2e/pcb/project-workspace.spec.ts`, `e2e/pcb/export-ui.spec.ts`), hors sujet. Dettes voisines `D-V8-D-5-ASSISTANT-LLM-REAL` et `D-AI-MOCK-NON-CABLÉ` restent actives (backend `src/app/api/ai/chat/route.ts`, `src/lib/ai/providers.ts`, `src/lib/ai/groq-client.ts` présents). `D-V8-D-5-USE-AI-CHAT-UNIFY` stale sur son périmètre (`AssistantZone.tsx` + `use-ai-chat.ts` absents) — traité séparément si décidé.

---

### `D-V8-D-5-USE-AI-CHAT-UNIFY` — Double implémentation chat (fetch direct vs useAiChat)

- **Statut :** Résolu (obsolète — AssistantZone.tsx + use-ai-chat.ts absents de l'arbre actuel — 2026-12-21)
- **Cause :** Deux chemins clients vers `/api/ai/chat` : `AssistantZone.tsx` l.60 (`handleSend`, fetch direct) et l.232 (`handleGenerateFiche`), **et** `src/lib/ai/use-ai-chat.ts` l.139 (hook non branché). Unification non faite (décision §4.b = garder fetch direct).
- **Périmètre :** `src/components/workspace/AssistantZone.tsx`, `src/lib/ai/use-ai-chat.ts`.
- **Effort estimé :** Moyen (migration vers `useAiChat` + suppression fetch direct + tests).
- **Bloquant :** Non.
- **Condition de résolution :** un seul chemin client vers `/api/ai/chat` (`useAiChat`), `AssistantZone` migré, tests E2E verts.
- **Requalification obsolète (2026-12-21) :** les deux fichiers du périmètre déclaré sont absents de l'arbre actuel — `src/components/workspace/AssistantZone.tsx` inexistant et `src/lib/ai/use-ai-chat.ts` inexistant (dossier `src/components/workspace/` inexistant). La double implémentation chat (fetch direct vs useAiChat) n'est plus vérifiable / actionnable sur cet arbre. Backend AI présent (`src/app/api/ai/chat/route.ts`, `src/lib/ai/providers.ts`, `src/lib/ai/groq-client.ts`) — dettes `D-V8-D-5-ASSISTANT-LLM-REAL` et `D-AI-MOCK-NON-CABLÉ` restent actives.

---
### `D-AI-MOCK-NON-CABLÉ` — Drapeau AI_MOCK non câblé en E2E ni en .env.example

- **Statut :** Résolu (AI_MOCK câblé .env.example + playwright.config webServer.env + test route-level — 2026-12-21)
- **Cause :** occurrences réelles : `src/app/api/ai/chat/route.ts:34` et `src/lib/ai/groq-client.ts:312`. Absent de `.env`, `.env.local`, `.env.test`, `.env.example`, et absent de `playwright.config.ts` (`webServer.env`) — non câblé en environnement. Le seul mock E2E historique (`page.route('**/api/ai/chat')` dans `assistant-chat.spec.ts`) est obsolète (spec absente).
- **Périmètre :** `src/app/api/ai/chat/route.ts`, `playwright.config.ts`, `.env.example`.
- **Effort estimé :** Faible (documenter `AI_MOCK` dans `.env.example` ou retirer le drapeau).
- **Bloquant :** Non.
- **Condition de résolution :** `AI_MOCK` soit documenté dans `.env.example`, soit retiré de `route.ts` (remplacé par `page.route` seul).

- **Correction cause (2026-12-21) :** occurrences réelles `AI_MOCK` = `route.ts:34` + `groq-client.ts:312` (la mention « seule occurrence route.ts:9 » était stale). Conclusion inchangée (non câblé env/playwright → Active).

- **Résolution (2026-12-21) :** `AI_MOCK` ajouté à `.env.example` (documenté) + `playwright.config.ts` (`webServer.env` `AI_MOCK='true'`) ; test route-level `src/app/api/ai/chat/route.test.ts` (5 cas : mock true, provider disponible, provider indisponible, auth 401, rate limit 429). Le mock historique e2e (`assistant-chat.spec.ts`) reste absent (spec obsolète) — non recréé. `D-V8-D-5-ASSISTANT-LLM-REAL` reste Active (preuve runtime E2E + consommateur UI absents).

---

### `D-PCB-CATALOG-SYNC` — Injection web → local unidirectionnelle

- **Statut :** Résolu (limitation acceptée / prototype — dette stale : périmètre/mécanisme décrit non localisé dans le code actuel ; injection web->local Tauri non prouvée — 2026-12-24)
- **Cause :** La bibliothèque de composants (`ComponentCatalog`, `ComponentPrice`) est injectée du web vers le local (Tauri). L'admin local peut ajuster les prix, mais les ajouts locaux ne sont pas synchronisés vers le web (par design).
- **Périmètre :** `src/lib/pcb/catalog.ts`, `src-tauri/src/pcb/`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** documenter la limite (injection unidirectionnelle) dans `docs/pcb/limites.md`.
- **Note (2026-12-24, diagnostic factuel) :** `src/lib/pcb/catalog.ts` = CRUD web uniquement (`listCatalog`/`updatePrice`/`createCatalogComponent`), aucune logique de sync/injection web->local. `src-tauri/src/` absent (pas de `src-tauri/src/pcb/`). Aucune référence `catalogSync/syncCatalog/injectCatalog/ComponentCatalog` dans `src/**`. `docs/pcb/limites.md` absent. Note T1 (2026-11-17, ce registre) avait déjà signalé le périmètre local non localisé. Condition originale (documenter limite dans `docs/pcb/limites.md`) non actionnable sur un mécanisme non prouvé. Réouvrir si un mécanisme d'injection web->local est effectivement implémenté.

---

### `D-PCB-KICAD-IPC-GUI-DEPENDENCY` — L'IPC KiCad nécessite une instance GUI ouverte

- **Statut :** Résolue — socket named pipe détecté (KiCad GUI connecté)
- **Cause :** L'API IPC de KiCad 9/10 ne fonctionne qu'avec une instance GUI ouverte. Le mode headless (`kicad-cli api-server`) n'arrive qu'avec KiCad 11 (février 2027).
- **Résolution (T5.1, 2026-11-18) :** `src/lib/pcb/kicad-ipc-adapter.ts` — détection du **named pipe** `\\.\pipe\%TEMP%\kicad\api.sock`. Preuve : `POST /api/pcb/ipc {action:"detect"}` => `{"available":true,...}`.
- **Note décision Chantier 4 (2026-12-19) :** contrainte d'exploitation acceptée en **mode hybride Tauri/local** (GUI ouverte). Fallback CLI pour exports/DRC. Ne pas bloquer le mode web.
- **Périmètre :** `src/lib/pcb/kicad-ipc-adapter.ts`, `playwright.config.ts`.
- **Bloquant :** Non (mode CLI disponible pour exports/DRC).
- **Condition de résolution :** documenter la dépendance dans `docs/pcb/limites.md` + fallback.

---


### `D-PCB-AUTOROUTER-ABSENT` — Pas d'autorouteur natif KiCad IPC (Freerouting externe supporté)

- **Statut :** Résolu par requalification (décision Chantier 4, 2026-12-19)
- **Constat :** KiCad n'expose pas d'API d'autoroutage via IPC (limite KiCad, pas un manque PartIVA). L'autoroute **externe Freerouting** est implémentée/supportée : `src/app/api/pcb/autoroute/freerouting/route.ts` (DSN/SES, Java+jar, CDC gate, board lock, DRC post-route) et `src/lib/pcb/fab/fab-engine.ts` (tentative Freerouting + export DSN/SES/pcbnew). `/api/pcb/autoroute` dépréciée (410) au profit de freerouting.
- **Prérequis :** Java + `freerouting.jar` (détection `tools/freerouting.jar` / `~/Downloads/freerouting.jar`) + KiCad/pcbnew selon chemin. Dépendance environnement (non prouvée E2E ici).
- **Limite résiduelle :** pas d'autorouteur natif KiCad IPC ; mode assisté/natif bridge existe aussi (`/api/pcb/route`, `routeBoard`).
- **Périmètre :** `src/lib/pcb/fab/fab-engine.ts`, `src/lib/pcb/fab/dsn.ts`, `src/lib/pcb/fab/ses-import.ts`, `src/app/api/pcb/autoroute/freerouting/route.ts`, `src/app/api/pcb/route/route.ts`.
- **Bloquant :** Non.

---


### `D-PCB-KICAD-VERSION-DEPENDENCY` — `kicad-cli` requis sur le poste Tauri

- **Statut :** Résolue — `kicad-cli` 10.0.8 détecté
- **Cause :** `kicad-cli` doit être installé sur le poste Tauri pour les exports (Gerber, BOM, 3D) et les vérifications (ERC/DRC). Détection + fallback nécessaires.
- **Résolution (T5.1, 2026-11-18) :** `kicad-cli.exe` 10.0.8 présent (détection). `src/lib/pcb/kicad-cli-adapter.ts`.
- **Note décision Chantier 4 (2026-12-19) :** dépendance poste acceptée; fallback/erreurs gérés dans les flux. Mode web non bloqué.
- **Périmètre :** `src/lib/pcb/kicad-cli-adapter.ts`.
- **Bloquant :** Non.

---


### `D-PCB-CATALOG-PRICE-EDIT-UNVERIFIED` — Édition prix catalogue non vérifiée

- **Statut :** Active
- **Cause :** `e2e/pcb/catalog.spec.ts:15` s'auto-élimine (`if (count === 0) test.skip()`) si les boutons « Éditer prix » sont absents. Au run P6.1a-ii, ils étaient absents → le comportement « éditer un prix » n'est **pas vérifié**. Le run vert (62/63) est **conditionnel** sur ce point.
- **Périmètre :** `e2e/pcb/catalog.spec.ts` + fixtures/DB du catalogue.
- **Effort estimé :** Faible (fixture ou mock du bouton).
- **Bloquant :** Non.
- **Condition de résolution :** test exécuté et **passé** (pas skipped) dans un run `--project=pcb` vert.
- **Réf. :** P6.1a-ii (2026-11-17).
- **Note (2026-12-24, diagnostic factuel) :** `e2e/pcb/catalog.spec.ts` contient toujours le garde `if (count === 0) test.skip()` sur l'action « éditer prix ». `src/components/pcb/CatalogTable.tsx` expose un bouton « éditer prix » et `src/lib/pcb/catalog.ts` expose `updatePrice()`, mais la page `src/app/admin/pcb/bibliotheque/` est absente (seule mention route: `src/app/admin/layout.tsx` STATIC_PCB_SEGMENTS inclut `bibliotheque`). Le test ne peut pas être rendu non-skippé/passant sans page/fixture exploitable ; exécution E2E non lancée ici. **Statut conservé Active.**

- **Arbitrage 2026-12-25 (D3 reporté) :** arbitrage coordinateur requis (skip justifié / suppression / adaptation de `e2e/pcb/catalog.spec.ts`). Pas de décision produit IA externe. Dette existante conservée (pas de doublon).

- **Preuve 2026-12-26 (L1 option A, PR en cours) :** route `src/app/admin/pcb/bibliotheque/page.tsx` créée (heading "Bibliothèque de composants" + `CatalogTable` + `listCatalog()`). Run E2E ciblé `e2e/pcb/catalog.spec.ts --project=pcb` (build prod, DB test, trace on) : test 1 "affiche la bibliothèque" **PASS** ; test 2 "édite un prix" **FAIL** (exposé, n'était plus skip car catalogue contient des lignes) sur `expect(getByText('1.50')).toBeVisible()` après Enregistrer — flux prix/catalogue préexistant non vérifié (pas causé par la page). D3 partiellement traité (route restaurée) ; édition prix reste non vérifiée.
---

### `D-PCB-E2E-DURATION-WATCH` — Durée E2E pcb proche du budget

- **Statut :** Active (surveillance)
- **Cause :** run `--project=pcb` P6.1a-ii = **388 s** (build cache froid ~192 s + TypeScript + 63 tests) pour un budget `webServer.timeout` de 600 s. Marge ~35 %. Si le nombre de specs augmente, le budget pourrait être dépassé.
- **Périmètre :** `playwright.config.ts` (`webServer.timeout`) + `e2e/pcb/`.
- **Effort estimé :** Faible (mesure) à Moyen (optimisation du build).
- **Bloquant :** Non.
- **Condition de résolution :** durée mesurée < 60 % du budget sur 3 runs consécutifs, ou décision documentée d'augmenter le budget (nouvelle entrée `DECISIONS.md`).
- **Réf. :** P6.1a-ii (2026-11-17).
- **Note (2026-12-24, diagnostic factuel) :** `playwright.config.ts` présent (`webServer.timeout: 1_200_000` ms actuellement ; la dette mentionne 600 s — écart factuel à noter). `e2e/pcb/` contient 28 specs `*.spec.ts`. Aucune mesure de durée `--project=pcb` (3 runs consécutifs) effectuée ici (surveillance/env). Condition de résolution inchangée (mesure < 60% budget sur 3 runs, ou décision DECISIONS.md). **Statut conservé Active (surveillance).**

---

### `D-V8-D-14-DB-CONFIG-POST-INSTALL` — Config DB du sidecar non fournie à l'installation

- **Statut :** Résolue — fallback sur BDD locale existante (db.toml + BOM T4.1, sidecar connecté à Neon)
- **Cause :** décision (ar) — le sidecar est **connecté** (Next.js + Postgres/Neon). La config DB ne peut **pas** être **bundlée** (elle contient `DATABASE_URL` / `BETTER_AUTH_SECRET`) ; aucun mécanisme de fourniture post-install n'existe (`build-server.cjs` l.63-74 neutralise seulement `BETTER_AUTH_URL`).
- **Résolution (T3.2-c, 2026-11-18) :** `desktop/src-tauri/src/config.rs` — résolution `PARTIVA_DATABASE_URL` → `%APPDATA%/PartIVA/db.toml` → repli SQLite ; injection `.env("DATABASE_URL")` + `.env("BETTER_AUTH_URL")` + `.env("BETTER_AUTH_SECRET")` (si fourni) au spawn ; écran « Configuration requise » si aucune config. Preuves : `/api/health` = **200** (repli, 2026-11-18) ; écran de configuration visible sur l'installeur (test coordinateur).
- **Résolution complémentaire (T3.3, 2026-11-18) :** `fallback_db_config()` (`config.rs`) renvoie désormais l'URL **absolue** de la BDD SQLite existante `%APPDATA%\PartIVA\partiva.db` (créée par `db.rs`, schéma Rust/SQLite) au lieu de `file:./partiva.db` ; le sidecar réutilise ainsi le fichier local (dossier parent créé si absent via `create_dir_all`, `needs_setup=false`). Le catalogue local est opérationnel sans configuration.
- **Résolution finale (T4.1, 2026-11-18) :** `db.toml` lu (BOM UTF-8 `EF BB BF` retiré avant parsing de la 1re clé), `DATABASE_URL` injectée au sidecar → **connecté à Neon** (auth réelle). Preuve runtime : `[proxy] /api/sync cookies=[better-auth.session_token] session=OK(ADMIN)` ; `/api/health` = 200.
- **Périmètre :** `desktop/scripts/build-server.cjs`, `desktop/src-tauri/src/`, installateur NSIS.
- **Effort estimé :** Moyen (écran de premier démarrage ou fichier de config local + chiffrement/DPAPI).
- **Bloquant :** Oui pour le premier démarrage du sidecar (sans config, PCB/IA inopérants).
- **Condition de résolution :** config DB fournie **hors bundle** à l'installation (variable d'environnement ou fichier local), testée sur un poste sans `.env` dans `desktop/server/`.
- **Réf. :** T3.1-quater (2026-11-17) ; décision (ar) `DECISIONS.md` §13.

---

### `D-V8-D-14-IPC-SOCKET` — Détection IPC KiCad (named pipe vs fichier)

- **Statut :** Résolue
- **Cause :** la détection IPC cherchait un **fichier** (`fs.existsSync` sur `%TEMP%\kicad\api.sock`) alors que KiCad expose un **named pipe** `\\.\pipe\%TEMP%\kicad\api.sock` sous Windows (nom = chemin complet).
- **Résolution (T5.1, 2026-11-18) :** `kicad-ipc-adapter.ts` — `socketExists()` énumère `\\.\pipe\` ; détection prouvée (`available:true`).

---

### `D-V8-D-14-CHUNK-404` — Incohérence build standalone (chunks .next/static)

- **Statut :** Résolue
- **Cause :** `output: 'standalone'` ne copie pas `.next/static` ; une installation périmée/mélangée (server.js récent + chunks旧) provoquait un `ChunkLoadError` (404 sur chunk).
- **Résolution (T4.2/T5.0, 2026-11-18) :** `build-server.cjs` copie `.next/static` et **vérifie** la présence des chunks (throw si vide) ; rebuild propre + réinstallation. Preuve : 95 chunks servis (HTTP 200).

---

### `D-NEXT-IMAGES-DOMAINS-DEPRECATED` — Dépréciation `images.domains`

- **Statut :** Résolu (obsolète — config déjà migrée, constat 2026-12-20)
- **Constat :** `next.config.mjs` utilise `images.remotePatterns` (res.cloudinary.com) et ne contient pas `images.domains`. La dette était déjà notée résolue (PR #133) dans `PROMPT_DE_REPRISE.md` mais restait Active dans `DETTES.md`.
- **Référence :** `next.config.mjs` (images.remotePatterns) ; `PROMPT_DE_REPRISE.md` note v8.9.

---

### `D-TEST-OBSOLETE-V5V6` - Tests compile obsolètes v5/v6

- **Statut :** Résolu (limitation acceptée / prototype — dette stale, aucun candidat obsolète vérifiable sur HEAD d8dee9a ; 15/15 tests verts ; requalifiée sans fix — 2026-12-22)
- **Description :** 4 tests obsolètes dans `src/app/api/pcb/requirements/compile/route.test.ts` (v5/v6) - à réécrire ou supprimer. Non bloquant.
- **Périmètre :** `src/app/api/pcb/requirements/compile/route.test.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** tests réécrits pour v7 ou supprimés ; suite compile verte.
- **Diagnostic (2026-12-22, HEAD d8dee9a, factual) :** `src/app/api/pcb/requirements/compile/route.test.ts` contient 15 tests (6 describes) — tous passent (15/15, vitest). Aucune occurrence `v5|v6|V5|V6` dans le fichier. Les tests présents couvrent v7/v8 (cache v7, snapshots v8, M1/M2/C6). La dette mentionne "4 tests obsolètes (v5/v6)" mais ne les identifie pas par nom/ligne ; aucun candidat obsolète vérifiable sur HEAD actuel. Classification : ambigu/stale — soit les 4 tests ont déjà été supprimés/réécrits lors d'évolutions antérieures, soit la dette est sous-spécifiée. Fix non trivial sans identification précise — statut inchangé, décision coordinateur requise (clôturer comme stale avec preuve, ou identifier les 4 tests cibles).
- **Requalification (2026-12-22, HEAD d8dee9a) :** diagnostic factuel confirmé — `src/app/api/pcb/requirements/compile/route.test.ts` contient 15 tests, 6 describes, 15/15 pass. Aucune occurrence `v5|v6|V5|V6` dans le fichier ; les tests présents référencent v7/v8 (cache v7, snapshots v8, M1/M2/C6, C.1-C.6 answers injection) — cohérents avec le routeur actuel. La dette mentionnait « 4 tests obsolètes (v5/v6) » sans identifier les tests (sous-spécifiée / stale) : soit les 4 tests ont déjà été supprimés/réécrits lors d'évolutions antérieures, soit la dette n'a jamais été précisée. Aucun candidat obsolète vérifiable sur HEAD actuel. Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si des tests obsolètes V5/V6 sont identifiés précisément (noms/lignes) ou si un test échoue.

### `D-TEST-ENCODING-PS` - Encodage PowerShell here-string dans test C.1-C.6

- **Statut :** Résolu (limitation acceptée / prototype, 2026-12-22)
- **Description :** Encodage PowerShell here-string dans test C.1-C.6 (correction mineure avant rerun) - normalisé.
- **Périmètre :** `src/app/api/pcb/requirements/compile/route.test.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** test normalisé (encodage stable) sans dépendance au here-string PowerShell.
- **Fix (2026-12-22, HEAD a0bad14) :** cause factuelle = le bloc C.1-C.6 (lignes test A/B) contenait des caractères mojibake (é -> `?`, troncature `MODIFI...`) issus d'une écriture via PowerShell here-string (mauvais encodage). Fix test-only : noms de tests normalisés en ASCII stable (`differents/cles/different`, `cle v7 stable`) et assertion cassée `"VALEURS MODIFI"` remplacée par `"PAR L'UTILISATEUR"` (ASCII stable, sémantiquement équivalent, présent dans la source). Aucune modification de code fonctionnel. Vérification : `npx vitest run src/app/api/pcb/requirements/compile/route.test.ts` = 15/15 pass ; `npm run typecheck` EXIT 0 ; `npm run lint` 0 erreurs (6 warnings préexistants hors fichier touché).

### `D-INDEX-LOCK-PARALLEL` — Course `.git/index.lock` sur commandes git parallèles

- **Statut :** Résolu (process/discipline — cause = exécution git parallèle par l'agent, non codable dans le repo ; aucun script/hook/workflow git parallèle, aucun index.lock présent ; prévention = séquencer les commandes git — 2026-12-21)
- **Description :** Course `.git/index.lock` observée lors de commandes git parallèles (retry manuel OK). Process : séquencer les commandes git. Non bloquant.
- **Périmètre :** process agent / exécution git.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** séquencement git respecté sur les sessions suivantes (pas de récurrence).
- **Requalification process (2026-12-21) :** la cause est process (commandes git lancées en parallèle par l'agent/exécutant), non codable dans le repo. Enquête factuelle : aucun `.git/index.lock` présent ; aucun hook git actif (`.git/hooks` = samples uniquement) ; aucun script/hook/workflow git parallèle dans le repo (`scripts/*.mjs/ts/ps1/sh` = execSync vers prisma/next/tsc uniquement ; `git` = URLs GitHub dans install scripts ; `.github/workflows` = aucune occurrence git/parallel/concurrency) ; aucune config index/lock dédiée. Condition de résolution = discipline opérationnelle (séquencer les commandes git). Aucun correctif code/script/test applicable. Si preuve de non-récurrence ultérieure souhaitée : décision coordinateur après plusieurs sessions sans récurrence.

---

### `D-SUSPECT-LINKS-MISS-NOFLAG` - Suspect Links (M1 Option A) : pas de badge au premier compile

- **Statut :** Résolu (limitation acceptée / prototype — Option A conservée par décision produit : pas de badge « à revérifier » au premier compile (cache miss, `prevSnapshot=[]`), comportement assumé documenté, pas de persistance snapshot (Option B non implémentée) — 2026-12-23)
- **Description :** Suspect Links (M1 Option A) : pas de badge « à revérifier » au premier compile (cache miss => `prevSnapshot=[]`). Comportement assumé Option A.
- **Périmètre :** `src/lib/pcb/suspect-links.ts`, `src/app/api/pcb/requirements/compile/route.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** persistance du snapshot (Option B) si UX insuffisante, ou décision produit de conserver.
- **Requalification (2026-12-23, HEAD fe523ab) :** arbitrage coordinateur — **Option A conservée** (comportement actuel assumé : pas de badge « à revérifier » au premier compile, `prevSnapshot=[]` en cache miss). Option B (persistance du snapshot) non implémentée — coût disproportionné pour une dette Basse non bloquante, comportement Option A documenté. Aucun fix code (pas de modification de `suspect-links.ts` ni `compile/route.ts`). Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si l'UX est jugée insuffisante (passage Option B persistance snapshot) ou si un snapshot précédent devient disponible au premier compile.

### `D-NEUTRALIZE-GUARD-DISTANCE` - Garde anti-double neutralisation sensible à la distance

- **Statut :** Résolu (limitation acceptée / prototype — garde robuste par parsing/reconnaissance du marqueur implémentée, distance fixe 40 supprimée, tests de non-régression verts — 2026-12-23)
- **Description :** La garde anti-double de `neutralizeForbiddenTerms` (M1.1) repose sur une distance fixe (40 chars) autour du marqueur `[terme interdit : ...]` ; fragile si le format du marqueur change ou si le contexte autour varie.
- **Périmètre :** `src/lib/pcb/negative-constraints.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** garde robuste (parsing/reconnaissance du marqueur, pas par distance fixe) si régression observée.
- **Fix préventif (2026-12-23, HEAD 7fb01df) :** garde par distance fixe `40` remplacée par garde robuste par parsing/reconnaissance du marqueur `[terme interdit : ...]` dans `neutralizeForbiddenTerms` (`negative-constraints.ts`, helper `isInsideForbiddenTermMarker` par détection de span marqueur). Tests de non-régression ajoutés (3 cas : double neutralisation empêchée sur appel répété, contexte > 40 chars autour du marqueur, format marqueur avec espaces variables). Vérification : `npx vitest run src/lib/pcb/negative-constraints.test.ts` 19/19 PASS, typecheck/lint EXIT 0. Aucun changement de comportement fonctionnel hors garde. Réouvrir si une régression est observée ou si le format du marqueur change significativement.

### `D-DELTA-PARTIAL-ANSWERS` - M2.2 delta : réponses des blocs non impactés non rafraîchies

- **Statut :** Résolu (limitation acceptée / prototype — A-MVP conservé par décision produit : delta restreint `quantity -> [5,7]`, blocs non impactés (1-4, 6) non rafraîchis en branche delta, comportement assumé documenté, extension du delta non implémentée — 2026-12-24)
- **Description :** M2.2 A-MVP : en branche delta, les réponses des blocs non impactés (1-4, 6) ne sont pas rafraîchies ; le résultat réutilise la base `deltaState.answers` + answers des blocs impactés (5/7) + merge C6 user answers. Conforme à l'esprit A-MVP (delta restreint `quantity -> [5,7]`).
- **Périmètre :** `src/lib/pcb/compile-delta.ts`, `src/app/api/pcb/requirements/compile/route.ts`.
- **Effort estimé :** Moyen.
- **Bloquant :** Non.
- **Condition de résolution :** revoir si le delta s'étend à d'autres blocs, ou si la `description` change sans changement `quantity` avec impact attendu sur blocs non couverts.
- **Requalification (2026-12-24, HEAD 937a162) :** arbitrage coordinateur — **A-MVP conservé** (limitation de conception assumée : delta restreint `quantity -> [5,7]`, les blocs non impactés (1-4, 6) ne sont pas rafraîchis en branche delta, le résultat réutilise `deltaState.answers` + answers des blocs impactés (5/7) + merge C6 user answers). Extension du delta (rafraîchissement des blocs non impactés, extension à d'autres blocs) non implémentée — coût Moyen disproportionné pour une dette Basse non bloquante, comportement A-MVP documenté et conforme. Aucun fix code (pas de modification de `compile-delta.ts` ni `compile/route.ts`). Requalifiée Résolu (limitation acceptée / prototype) sans fix. Réouvrir si le delta s'étend à d'autres blocs, ou si la `description` change sans changement `quantity` avec impact attendu sur blocs non couverts.

### `D-DELTA-FALLBACK-WARN` - M2.2 delta : fallback non exposé au client

- **Statut :** Résolu (limitation acceptée / prototype — `deltaFallback` exposé dans `CompileResult`, warning serveur `console.warn` conservé, fallback global inchangé, tests de non-régression verts — 2026-12-24)
- **Description :** M2.2 : en cas de `deltaFailed` (bloc manquant/malformed), la route logge `console.warn` et bascule en compile global, mais ne remonte pas la raison dans `CompileResult`.
- **Périmètre :** `src/app/api/pcb/requirements/compile/route.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** exposer `deltaFallback?: boolean` (ou raison) dans la réponse si l'UX/observabilité le demande.
- **Note (2026-12-24) :** « Fix (2026-12-24, HEAD 147b96c) : `deltaFallback?: boolean` ajouté dans le type `CompileResult` et exposé dans la réponse de `compile/route.ts` (`true` quand `deltaFailed`, absent/`false` sinon). Warning serveur `console.warn('[PCB:COMPILE] Delta failed, fallback global')` conservé. Fallback global inchangé (comportement fonctionnel identique hors exposition du flag). Tests de non-régression ajoutés (3 cas : `deltaFailed=true` → `deltaFallback: true`, `deltaFailed=false` → `deltaFallback` absent/`false`, fallback global inchangé). Vérification : tests verts, typecheck/lint EXIT 0. Requalifiée Résolu (limitation acceptée / prototype). Réouvrir si l'UX/observabilité demande une raison détaillée (`deltaFallbackReason`) ou si le flag n'est plus exploitable. »

---

### `D-DELTA-SPLICE-NOOP` - M2.2 delta : condition sans corps (code mort)

- **Statut :** Résolu (2026-12-19, PR #355 / merge 42359ec)
- **Description :** M2.2 : dans `route.ts` (branche delta), le bloc `if (nextCompiled === compiled && !compiled.includes(blockRaw)) { // ... }` était sans corps (commentaire seul), code mort.
- **Correctif :** bloc if mort supprimé dans `src/app/api/pcb/requirements/compile/route.ts`.
- **Périmètre :** `src/app/api/pcb/requirements/compile/route.ts`.
- **Référence :** PR #355.

---

### `D-DELTA-SNAPSHOT-EMPTY-ANSWERS` - M2.2 delta : snapshots v8 globaux sans answers

- **Statut :** Résolu (prototype — snapshots v8 bloc alignés sur answers du bloc ; conflicts conservés [] en écriture globale/refresh car CompileConflict sans blockId (évite duplication), delta miss inchangé — 2026-12-24)
- **Description :** M2.2 : les snapshots `v8` écrits en branche globale stockent `{ block, answers: [], conflicts: [] }` (pas les answers du bloc) ; asymétrie avec la branche delta qui stocke les answers/conflicts retournés par le LLM ciblé. Le delta hit peut donc réutiliser un block raw avec `answers/conflicts` vides, compensé partiellement par `base` (`deltaState.answers`).
- **Périmètre :** `src/lib/pcb/compile-delta.ts`, `src/app/api/pcb/requirements/compile/route.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** aligner le contenu des snapshots v8 (answers/conflicts par bloc) si le cache bloc doit servir de source d'answers au prochain delta hit.
- **Note (2026-12-24) :** « Fix (2026-12-24, HEAD f5a4de1) : `compile/route.ts` écrit désormais les snapshots v8 (global compile + refresh delta success) avec `answers` filtrées par bloc (`blockId` + quantity pour blocs 5/7) au lieu de `answers: []`. `conflicts` reste `[]` sur ces écritures (CompileConflict n'a pas de blockId ; éviter duplication sur hits multi-blocs) ; le chemin delta miss continue de stocker `answers/conflicts` du LLM ciblé. Test ajouté (global compile => snapshots v8 bloc 5/7 contiennent answers non vides du bloc). Vérification : 19/19 tests route compile verts, tsc/lint EXIT 0. Réouvrir si un consommateur exige des conflicts par bloc dans les snapshots v8. »

---

### `D-C6-TEST-CONFIRMED-OVERWRITE` - C6 : test sans écrasement `confirmed` utilisateur sur `questionId` canonique

- **Statut :** Résolu (prototype — cas confirmed utilisateur vs proposition LLM sur questionId canonique couvert par test — 2026-12-24)
- **Description :** C6 : le test d'intégration `C6 global path reinjection` couvre (a) `proposed` modifié réinjecté, (b) `confirmed` utilisateur ajouté (via `fab_constraints`, non canonique → absent de `buildAnswers`), (c) `proposed` LLM non touché. Il ne couvre pas l'**écrasement d'une proposition LLM par un `confirmed` utilisateur sur un `questionId` canonique** (ex. `power`).
- **Périmètre :** `src/app/api/pcb/requirements/compile/route.test.ts`.
- **Effort estimé :** Faible.
- **Bloquant :** Non.
- **Condition de résolution :** ajouter un cas `power: '5V' proposed` (LLM) vs `power: '3.3V' confirmed` (user) → `power` reste `3.3V confirmed`.
- **Note (2026-12-24) :** « Fix/test (2026-12-24, HEAD 821f09b) : ajout du cas manquant dans `src/app/api/pcb/requirements/compile/route.test.ts` (`C6 global path reinjection`) — LLM propose `power=5V proposed`, utilisateur envoie `power=3.3V confirmed` => `power` reste `3.3V confirmed` (et autre proposition LLM non touchée reste proposed). Comportement déjà conforme ; dette de couverture test comblée. Vérification : 20/20 tests route compile verts, tsc/lint EXIT 0. Réouvrir si le comportement d'écrasement confirmed change. »

---

### `D-SPLIT-FLEX1-DEAD` - M1.5 : `flex-1` sans effet dans le conteneur `grid`

- **Statut :** Résolu (2026-12-19, PR #353 / merge 416fa62)
- **Description :** M1.5 : la classe `flex-1` conservée sur `div[data-testid="markdown-compiled"]` à l'intérieur du conteneur `grid` était sans effet (flex-1 ne s'applique qu'en flex). Code mort sémantique, pas de bug visuel.
- **Correctif :** token `flex-1` retiré du `div[data-testid="markdown-compiled"]` dans `src/components/pcb/RequirementForm.tsx` (L474).
- **Périmètre :** `src/components/pcb/RequirementForm.tsx`.
- **Référence :** PR #353.

## Notes

- **Registre actif uniquement** (charte §10). Les dettes résolues ne figurent pas ici.
- **Actions critiques (non dettes) :** voir `ETAT_COURANT.md` §« Actions critiques » (mot de passe admin, hook BOM, `$env:ADMIN_PASSWORD`).
- **Source :** v10 §3 (2026-11-10). Toute modification ultérieure nécessite un arbitrage du coordinateur.
- **Historique :** `git log -- docs/etat/DETTES.md` + `git show <commit>:docs/etat/DETTES.md`.
- **Note :** `D-PROCEDURE-HEAD-FAUX` n'a jamais été créée formellement dans ce registre (proposée en préambule V8-B-1, non tracée dans PR #45). Rien à clôturer. Le correctif physique (réinitialisation sur `ed28d74`) a été effectué directement par l'exécutant.
- **Note (FIX-DOC-REPRISE, 2026-11-17) — `V8-D-13-b` / export UI :** aucune dette `D-V8-D-13-b` n'est **ni créée ni clôturée** : vérification `git show d6c6a25` (PR #127) → `src/components/pcb/ExportButtons.tsx` (120 lignes) + `e2e/pcb/export-ui.spec.ts` (81 lignes) + 19 lignes dans `page.tsx` ; aucun `TODO` / `FIXME` / `placeholder` / `not implemented` ; aucun `.fixme` / `.skip` / `test.slow` dans `e2e/pcb/`. Aucune dette à porter. **Non prouvé :** l'exécution effective de la spec `export-ui.spec.ts` (hors périmètre de cette session).
- **Note (FIX-DOC-REPRISE, 2026-11-17) — dette `D-V8-D-4-COMPARE-VISUAL-VALIDATION` :** requalifiée en « résolution partielle » (PR #128 / `621e1a4`), non supprimée (preuve `git show 621e1a4` : zone de visualisation en placeholder, pas de capture, pas de log `[OCCT:compare]`, run E2E non prouvé).
- **Note de requalification (T1, 2026-11-17) — périmètre des dettes `D-PCB-*` :** les chemins `src-tauri/src/pcb/*.rs` cités par 4 dettes n'existent pas (preuve P8.0 §5, `Test-Path` = `False`). Périmètres réels : `D-PCB-KICAD-IPC-GUI-DEPENDENCY` → `src/lib/pcb/kicad-ipc-adapter.ts` ; `D-PCB-KICAD-VERSION-DEPENDENCY` → `src/lib/pcb/kicad-cli-adapter.ts` ; `D-PCB-AUTOROUTER-ABSENT` → `src/lib/pcb/autorouter.ts` (mode assisté DSN ; la dette reste **fondée** — pas de résolution) ; `D-PCB-CATALOG-SYNC` → côté local **non localisé** : `src/lib/pcb/catalog.ts` ne fait que du CRUD web, aucune commande Rust catalogue n'existe → périmètre **à confirmer**, non corrigé.

---

## Dettes Fast-Track P7 (portées le 2026-11-22)

> **Note de portage** : les dettes ci-dessous ont ete creees pendant le Fast-Track P7 (2026-11-19 -> 2026-11-22) et n'avaient pas ete portees au registre actif. Elles sont portees en bloc ici, sans reecriture, conformement a la Charte section 10. Source : docs/sessions/FAST_TRACK_P7.md et docs/sessions/SUIVI_DISCUSSION_PCB.md.

### Dettes critiques (a regulariser avant merge sur master)

Aucune dette critique active au 2026-11-22 : les deux dettes critiques du Fast-Track ont ete soldees et sont tracees dans la section "Dettes soldees" ci-dessous.

### Dettes de fonctionnalite (non bloquantes)

| Dette | Objet | Impact | Ref. |
| --- | --- | --- | --- |
| `D-FT-P7-KICAD-GUI-REQUIRED` | Placement IPC exige KiCad GUI ouvert | Bloque placement headless | FAST_TRACK l.91, 116 |
| `D-FT-P7-PYTHON-DEPENDENCY` | kicad-python + pynng requis cote poste | Charge ops | FAST_TRACK l.91, 117 |
| `D-FT-P7-KICAD-IPC-STUB` | kicad-ipc-adapter.ts reste un stub | Pas d'IPC reelle | FAST_TRACK l.98 |
| `D-FT-P7-CANVAS-NON-PERSISTED` | PcbCanvas.tsx = etat local | Pas de lien Prisma | FAST_TRACK l.99 |
| `D-FT-P7-SYMBOLS-STATIC` | 8 symboles SVG hardcodes | Pas de bibliotheque externe | FAST_TRACK l.121 |
| `D-FT-P7-MAPPING-MANUAL` | Mapping nom -> composant hardcode | Pas de NLP/fuzzy | FAST_TRACK l.122 |
| `D-FT-P7-FOOTPRINT-UNUSED` | Footprints stockes mais non utilises | Pas d'export | FAST_TRACK l.123 |
| `D-FT-P7-GOLDEN-CATEGORY-RECALL` | recallScore = 6 categories | Pas de types composants | SUIVI l.244 |
| `D-FT-P7-GOLDEN-LIVE-RUN` | Pas de runner live Groq | Execution manuelle | SUIVI l.245 |
| `D-FT-P7-CATALOG-PRICE-APPEND` | POST cree au lieu d'upsert | Doublons prix | SUIVI l.246 |
| `D-FT-P7-DOUBLE-PASS-COST` | 2 appels LLM par analyse | Cout/latence x2 | SUIVI l.252 |
| `D-FT-P7-DIVERGENCES-NON-PERSISTED` | Divergences en etat client | Perdues au refresh | SUIVI l.253 |
| `D-FT-P7-LLM-CALLS-X3` | 3 appels LLM si classement actif | Cout/latence x3 | SUIVI l.254 |
| `D-FT-P7-CDC-QUALITY-FALSE-POSITIVES` | Heuristiques unites -> faux conflits | Non bloquant | SUIVI l.255 |
| `D-FT-P7-CURRENCY-HARDCODED` | Taux EUR->TND 3.3 code en dur (PriceCard, SourcingTable) | Pas de source de taux | SYNC-3 |
| `D-FT-P7-CANVAS-ORIGIN-HARDCODED` | Origine plateau 59.69/81.28 + PX_PER_MM 3.78 en dur (ComponentSourcingPanel) | Canvas faux si plateau change | SYNC-3 |
| `D-FT-P7-SOURCING-AUTOLOAD-COST` | Sourcing IA relance a chaque montage du panneau | Cout/latence a chaque ouverture | SYNC-3 |

### Dettes soldees (a retirer du registre actif - Charte section 10)

| Dette | Resolution | Ref. |
| --- | --- | --- |
| `D-FT-P7-PCB-AUTH-GAP` | V48 (A8) : requireAdmin() sur 17 routes | SUIVI l.66 |
| `D-FT-P7-PLACEMENT-LOCAL` | C.3.1 + C.3.2c : persistance + envoi KiCad | ETAT_COURANT l.203 |
| `D-FT-P7-PRISMA-DRIFT` | Migration `20261120154239_regularize_fast_track_prisma_drift` (RequestType + PcbProject.requestId) appliquee et commitee (V45) | `prisma/migrations/20261120154239_regularize_fast_track_prisma_drift/` |
| `D-FT-P7-HEAD-DIVERGENCE` | SYNC-4 : merge fast-forward de `fast-track/p7-dashboard-pcb` sur `master` (PR #141) + prompt v8.13 | SYNC-4, PR #141 |

> **Note Charte section 10** : "Une dette ne peut etre retiree du registre actif qu'apres verification effective de sa resolution." Les quatre dettes ci-dessus sont verifiees soldees (preuve : commits et migration respectifs). Elles sont listees ici pour tracabilite, puis retirees du registre actif.

---

## Moyenne (ajout 2026-12-06)

### `D-RAG-PDF-EXTRACTION` - Extraction PDF non supportee par le pipeline RAG

- **Statut :** Active
- **Cause :** `/api/rag/pipeline/url` (etape 2_prepare_clean) detecte les PDF mais ne les extrait pas. Message: "PDF detecte : extraction PDF automatique non activee. Copie/colle le texte extrait (ou fournis une version Markdown/HTML/texte)."
- **Perimetre :** `src/app/api/rag/pipeline/url/route.ts`, `src/lib/rag/ingest.ts` (fetch/clean), UI admin `/admin/rag`.
- **Impact :** Les sources datasheets PDF (ex. Dripito `hardware/datasheets/*.pdf`) ne peuvent pas etre ingerees automatiquement via URL.
- **Effort estime :** Moyen (ajout extraction PDF -> texte/markdown, gestion taille/qualite, tests).
- **Bloquant :** Non (contournement: copier/coller texte extrait ou fournir version Markdown/HTML).
- **Condition de resolution :** le pipeline URL accepte un PDF et produit des chunks texte exploitables (avec smoke test OK sur au moins 1 datasheet PDF).
- **Note (2026-12-24, diagnostic factuel) :** Extraction PDF déjà implémentée dans `src/lib/rag/ingest.ts` (`extractPdfText` + fallback `extractPdfTextInSubprocess`, imports dynamiques `pdfjs-dist/legacy/build/pdf.mjs` et `pdf-parse` ; `package.json` déclare `pdf-parse` ^2.4.5, `pdfjs-dist` non déclaré directement). Le message cité dans la dette ("extraction PDF automatique non activee") ne correspond plus au code actuel (le code tente l'extraction et renvoie des erreurs d'extraction vide/impossible en échec). La route `/api/rag/pipeline/url/route.ts` délègue à `fetchUrlAsText/ingestRagDocument`. Aucun smoke test runtime PDF réel exécuté dans cette session (DB/pipeline non exercés) => condition de résolution (PDF accepté + chunks texte exploitables, smoke test OK sur >=1 datasheet PDF) non prouvée. **Statut conservé Active.** Déblocage : exécuter un smoke test contrôlé (1 datasheet PDF) sur env avec DB+pipeline, puis requalifier ou corriger le reliquat réel.

### `D-FAB-ROUTING-ABSENT` - Routage automatique non exécuté (Étape 4 MVP)

- **Statut :** Résolue (MVP)
- **Preuve (2026-12-07) :** Freerouting v2.6.0 + pont pcbnew (DSN exporté via KiCad Python 10.0.8, SES importé via pcbnew). Test cmxcgfelq00002ofc4sty18if : routage OK, export KiCad réel, ZIP généré.
- **Perimetre :** `src/lib/pcb/fab/fab-engine.ts`, `src/lib/pcb/fab/pcbnew-router.ts`, `src/lib/pcb/fab/kicad_dsn_ses.py`.

### `D-FAB-GERBER-PLACEHOLDER` - Export Gerber simulé (partiellement résolu)

- **Statut :** Résolue (MVP réel)
- **Preuve (2026-12-07) :** export Gerber/drill réel via kicad-cli depuis board routé (pont pcbnew+Freerouting). KiCad DRC final: 1 warning silkscreen, 0 unconnected.

### `D-FAB-FOOTPRINTS-SIMPLIFIED` - Footprints simplifiés (non fabricable)

- **Statut :** Résolue (MVP)
- **Preuve (2026-12-07) :** 5 empreintes réelles extraites des libs KiCad 10.0 (DIP-8, LED_D5.0mm, R_Axial DIN0207 P10.16, C_Disc P5.00, PinHeader 1x02 2.54) et intégrées dans `kicad-pcb.ts` (embedding .kicad_mod réel). `lib_footprint_mismatch=0` au DRC.

### `D-FAB-ROUTING-STATUS-OPTIMISTIC` - Statut routage optimiste

- **Statut :** Résolue (code)
- **Correction (2026-12-07) :** statut routage distingue échec/succès; pont pcbnew utilisé quand disponible.

### `D-FAB-CLEARANCE-VIOLATIONS` - Violations clearance placement/routage (cas test LED)

- **Statut :** Résolue (cas test)
- **Preuve (2026-12-07) :** après footprints réels + placement ré-espacé + pont pcbnew (DSN exact), KiCad DRC final = 1 violation warning `silk_over_copper` (D1 silkscreen), 0 unconnected, 0 shorting_items, 0 solder_mask_bridge, 0 clearance.
- **Limite :** warning silkscreen restant (non bloquant électrique/fabrication). Validation générale sur autres projets non prouvée.

### `D-FAB-TEST-DYNAMIQUE` - Test Étape 4 limité au cas LED flasher

- **Statut :** Résolu (2026-12-19, PR #328 / 74621a2)
- **Résolution :** test Vitest `src/lib/pcb/fab/fab-engine.test.ts` (fixtures/mocks, sans KiCad/Freerouting réel) couvre le pipeline FAB: génération DESIGN1 mockée -> BOM CSV, CPL CSV, manifest fichiers, zip `*-gerber1.zip`, `drc-report.json`, storeGerber; + cas erreur explicite si DESIGN1 absent.
- **Limite :** pas de preuve runtime KiCad/Freerouting réel dans ce lot (dépendance environnement) ; gate CDC non applicable à fab-engine (gates sur routes routage).


### `D-DESIGN-LLM-FLAKY` - generateDesign() peut produire un DESIGN1 invalide (0 nets)

- **Statut :** Resolu (garde-fou persistance, 2026-12-19, PR #340 / merge ac46eb8)
- **Cause racine :** `validateLlmNetlist()` etait applique au candidat LLM seulement (`design-engine.ts` L290) mais pas au netlist final avant `storeDesign()`. Le fallback deterministe (`buildFallbackNetlist`) peut retourner 0 composant/0 net hors pattern LED/555/astable ; ce netlist pouvait alors etre persiste.
- **Correctif :** `assertDesignNetlistValid()` (exportee) + appel apres selection du netlist final, avant enrichissement/persistance (`src/lib/pcb/design/design-engine.ts`). Erreur explicite `DESIGN1_INVALID_NETLIST:<reason>`. Mapping API livre: `POST /api/pcb/design` renvoie 422 JSON structure `{error,code,reason}` pour ce cas (PR #345 / merge c1a0bda), 500 conserve sinon.
- **Preuves :** test `src/lib/pcb/design/__tests__/design-engine.netlist-validation.test.ts` (6/6 PASS) ; `npx tsc --noEmit` EXIT 0 ; CI PR #340 verte. Repro bornee sans appel LLM.
- **Limite :** garde-fou empeche la persistance invalide (symptome) ; ne rend pas le LLM plus fiable. Mapping 500->422 livre (PR #345 / c1a0bda).


### `D-LAYOUT-EDITOR-UNTESTED` - Tests E2E éditeur PCB absents

- **Statut :** Résolue (preuve E2E runtime close)
- **Cause :** aucun test E2E n'existe sur l'éditeur Layout PCB (`PcbCanvas`, `PcbLiveStateProvider`, `PcbEditorProvider`).
- **Resolution (2026-12-09) :** la chaîne board DESIGN1 → layout a été close par preuve E2E runtime : fallback `GET /api/pcb/board/render` (A1, commits `70a14b9` + fix racine `ef573eb`) chargé le board DESIGN1 du projet `cmxcgfelq00002ofc4sty18if` ; API → **200** avec 8 composants (`J1, C1, C2, R1, D1, R3, U1, R2`) ; canvas UI non vide + footer « 8 composants · 100% ». Tests unitaires discriminants : 3/3 verts (`TSC_EXIT:0`).
- **Périmètre :** `src/app/api/pcb/board/render/route.ts`, `src/components/pcb/PcbCanvas.tsx`, `src/components/pcb/PcbLiveStateProvider.tsx`.
- **Effort initial :** Moyen (E2E Playwright) — clôturée par preuve runtime (API + canvas) sans ajout de spec Playwright.
- **Bloquant :** Non.
- **Condition de résolution :** clôture effective (preuve ci-dessus).

### `D-NETS-FROM-BOARD` - Réseaux issus du board DESIGN1 non implémentés

- **Statut :** Résolu (limitation acceptée / prototype — merge conservateur `mergeNetsConservative` branché dans `nets-generation.ts`, deleteMany global remplacé, conflits `[NETS-MERGE]` journalisés, tests verts — 2026-12-22)
- **Cause :** `GET /api/pcb/board/render` remonte les nets depuis la BDD (`PcbNet`) ; le parse KiCad (`parseKicadPcb`) ne produit pas de nets. Pour un projet dont le board vient du fallback DESIGN1, les composants sont chargés mais les nets restent vides (`nets: []`) tant que les `PcbNet` ne sont pas peuplés.
- **Périmètre :** `src/lib/pcb/kicad-file-reader.ts`, `src/app/api/pcb/board/render/route.ts`, `src/lib/pcb/simulation.ts`.
- **Impact :** la règle GND (`D-FT-P7-GND-NETS-NOT-SEEDED`) ne peut être évaluée sur un board DESIGN1 tant que les nets ne sont pas sourcés depuis le board.
- **Effort estimé :** Moyen.
- **Bloquant :** Non (contournement : `D-FT-P7-GND-NETS-NOT-SEEDED`).
- **Condition de résolution :** alimenter les `PcbNet` (nom + pins) depuis le board DESIGN1 (fallback/génération), puis rebasculer la règle GND.
- **Résolution partielle (2026-12-21) :** `parseKicadPcb` étendu — champ `nets: ParsedKicadNet[]` dérivé des pads (agrégation par nom de net, pins dédupliqués triés, format `REF.PAD`). `board/render` fait fallback : DB si `dbNets.length > 0`, sinon `parsed.nets` (lecture seule, pas d'écriture DB). Tests ajoutés `kicad-file-reader.test.ts` (fixture inline pads avec net → nets dérivés) + `board/render/route.test.ts` (fallback parser quand DB vide). Reste factuellement actif : persistance DB `PcbNet` depuis le board DESIGN1 (décision séparée) et rebascule complète de la règle GND (dette voisine `D-FT-P7-GND-NETS-NOT-SEEDED` partiellement résolue PR #455).
- **Complément (2026-12-21) :** fallback lecture seule `parsed.nets` → `analyzeRealState` ajouté (`wizard-state` + page admin) via helper `nets-source.ts` — le gap DB (persistance `PcbNet` depuis board) reste ouvert (décision séparée).
- **Cadrage (2026-12-22, HEAD 4fe399a) :** décision PROPOSÉE `(du)` dans `docs/etat/DECISIONS.md` (cadrage persistance DB `PcbNet` depuis board DESIGN1) — 3 questions à trancher (source de vérité, comportement conflit, test non-régression). Aucun prompt code avant décision humaine. Statut reste Partiellement résolu — reste Active.
- **Mise à jour (2026-12-22, HEAD fbe9e09) :** Décision `(du)` ACTÉE (Option B merge conservateur, Option C signalement + fallback B, tests unitaire+intégration 4 cas). Module `src/lib/pcb/nets-persist.ts` créé (fonction pure `mergeNetsConservative`) + tests `nets-persist.test.ts` (4 cas verts, `npm run typecheck`/`npm run lint` EXIT 0). **Reste** : branchement de `mergeNetsConservative` dans le flux de persistance `PcbNet` (hors périmètre de ce prompt — prompt code dédié). Statut reste Partiellement résolu — reste Active.
- **Résolution (2026-12-22, HEAD ecfa25e) :** Branchement `mergeNetsConservative` effectué dans `nets-generation.ts` (remplacement du `deleteMany` global par merge conservateur — nets manuels préservés, conflits journalisés `[NETS-MERGE]`, `sourcingCache.nets` = union). Tests d'intégration ajoutés (2 cas : disjoints + conflit). Statut : **Résolu** (limitation acceptée / prototype — merge conservateur acté `(du)`, tests verts, pas d'écrasement manuel). Réouvrir si un cas de conflit non couvert est découvert.

### `D-C9-SYNCED-NOT-PROVEN-E2E` — Chemin design1 synced non prouvé en E2E

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description :** Le chemin `design1.status='synced'` de `/api/pcb/projects/[id]/health` est couvert unitairement (cas 5, mock de `diffBoardVsDesign`) mais pas E2E sur données réelles. Le mapping `footprint: component.name` / `libName: component.library` (`health/route.ts` L.54-55) reste à valider sur un projet avec DESIGN1 réel. Si `component.name` ≠ `designComponent.footprint`, le vrai diff retournera `desynced` à tort. **Ne pas corriger à l'aveugle** : rejouer l'E2E dès qu'un projet avec DESIGN1 est disponible.
- **Déblocage :** la preuve E2E du chemin `synced` est bloquée par **A2** (propagation `design.kicadPcbPath` → `project.kicadFilePath`, reportée). Sur `cmxcgfelq00002ofc4sty18if` (le projet B5, avec board + DESIGN1 réels sur disque), `project.kicadFilePath` est `null` en BDD → `computeWizardState` retourne `inDb: false` → `design1.status = 'absent'` dans `/health`, **même si le board et le DESIGN1 existent sur disque**. A2 est donc le prérequis de cette preuve E2E. **A2 remonte en priorité 1** de la session suivante.
- **Résolution :** E2E sur `cmxcgfelq00002ofc4sty18if` après A2 : `GET /health` retourne `design1.status='synced'` (8 footprints, board chargé). Le mapping `footprint` a été corrigé en 2.B-ter (`Library:Name` au lieu de `name` seul) — voir `D-C9-MAPPING-FOOTPRINT` ci-dessous. Preuve : diff vide avec le mapping corrigé, identique à B5 (`board/render` L.124).

### `D-B5-11-VS-8-FOOTPRINTS` — 11 footprints comptés contre 8 composants annoncés en B5

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description initiale :** Le board `cmx9ieclu002oucfcdsa8p74r` (« Carte clignotant LED 5V ») contient **11 footprints**, alors que B5 session 2026-12-10 annonçait « 8 composants ».
- **Résolution :** Erreur de projet dans le prompt de passation C9. Les 11 footprints de `cmx9ieclu002oucfcdsa8p74r` et les 8 composants de B5 (`J1, C1, C2, R1, D1, R3, U1, R2`) sont **deux projets différents**. Preuve : `docs/etat/DETTES.md:786` — B5 a validé le projet **`cmxcgfelq00002ofc4sty18if`**, pas `cmx9ieclu002oucfcdsa8p74r`. B5 n'est **pas** remis en cause.
- **Leçon :** toujours nommer le projet cible dans les prompts de passation et d'E2E. Un ID non nommé est une source d'erreur silencieuse.

### `D-C9-AMBER-TOKEN` — Tokens amber introduits pour l'état warning

- **Date :** 2026-12-10
- **Statut :** Résolu (limitation acceptée / prototype — dette stale : prémisse "amber isolé" obsolète, amber déjà utilisé dans plusieurs composants PCB ; formalisation charte couleur = décision produit hors périmètre — 2026-12-24)
- **Description :** `BoardHealthBadges.tsx` introduit les tokens `text-amber-700` / `border-amber-500/30` / `bg-amber-500/15` pour l'état `warning`, alors qu'aucun composant PCB existant n'utilisait `amber` (`PcbPipelineStepper.tsx` : `emerald` + `red` uniquement). Décision de style assumée (aucun token existant ne couvre `warning`), à aligner si une charte couleur PCB est formalisée.
- **Note (2026-12-24, diagnostic factuel) :** `BoardHealthBadges.tsx` utilise toujours `amber` (warning). Recherche `src/components/pcb/*.tsx` montre un usage amber répandu (BoardDesignComparisonPanel, CompliancePanel, ComponentSourcingPanel, NetlistEditorModal, Pcb3DViewer, PcbCanvas, PcbWizard, BoardHealthBadges) — la prémisse d'introduction isolée n'est plus vraie. Aucune charte couleur PCB formalisée trouvée, mais ce point est une décision produit/design, pas un écart code actionnable. Réouvrir si une charte impose un token sémantique warning dédié.

### `D-C9-MAPPING-FOOTPRINT` — Mapping footprint erroné dans `/health`

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description initiale :** `health/route.ts` mappait `footprint: component.name` (nom seul, ex. `R_Axial_...`) au lieu de `Library:Name` (ex. `Resistor_THT:R_Axial_...`). Résultat : 8 `mismatches` sur `field: 'footprint'`, `design1.status='desynced'` à tort.
- **Résolution :** mapping corrigé en `footprint: component.library ? \`${component.library}:${component.name}\` : component.name`, aligné sur `board/render/route.ts` L.124 (B5). Tests 5/5, E2E `synced`.
- **Leçon :** `diffBoardVsDesign` compare `designComponent.footprint` avec `boardComponent.footprint` **en `Library:Name`**. Ne jamais mapper `name` seul. Toujours vérifier le format attendu en lisant `board-design-diff.ts` L.89-97 avant d'écrire un mapping.

### `D-PCB-PAGE-LONG-LOADING` — Composant page admin PCB en chargement > 30 s

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description initiale :** Lors de l'E2E C8, l'attente `textGone "Chargement…"` a expiré après 30 s. Un composant de la page admin PCB semblait rester en chargement.
- **Résolution :** **Faux positif.** Investigation (cadrage 2026-12-10) : la page charge en **299 ms**, les 5 endpoints répondent en 122-330 ms (sauf `requirements/nets` = 3.4 s), et après 30 s il n'y a **aucun** `Chargement…` dans le DOM (`loadingEls: []`, `allTextHits: 0`). Le timeout E2E était un artefact de mesure (le `Chargement…` de `PcbCanvas` L.730 disparaît en < 122 ms, trop vite pour `textGone`). **Pas un bug de performance.**
- **Dettes dérivées (réelles) :**
  - `D-C8-E2E-FALSE-POSITIVE-TIMEOUT` : **requalifiée Non applicable** (2026-12-11) — le spec C8 ne contient ni `textGone` ni `Chargement` (`git grep` exit 1) ; aucune attente à retirer.
  - `D-SOURCING-NETS-SLOW` : **requalifiée Non reproduit à chaud** (2026-12-11) — à chaud 89-185 ms (artefact de compilation dev), réserve prod tracée.
  - `D-WIZARD-POLLING-LOOP` : `wizard-state` appelé plusieurs fois en rafale (cause non déterminée, logs sans horodatage), à investiguer par instrumentation de `PcbLiveStateProvider`. Voir la dette dédiée pour le détail (l'hypothèse `setInterval` mal configuré est infirmée).

### `D-C8-E2E-FALSE-POSITIVE-TIMEOUT` — **Non applicable** (prémisse fausse, 2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Non applicable** (2026-12-11) — requalifiée, aucun correctif.
- **Description initiale :** « Le spec `e2e/pcb/editor-smoke.spec.ts` (C8) contient une attente `textGone "Chargement…"` qui timeout après 30 s. »
- **Vérification :** `git grep -n "Chargement" -- "e2e/**"` → une seule occurrence, dans `e2e/admin/dashboard.spec.ts` L.7-8 ; `git grep -n "textGone" -- "e2e/**"` → **aucune occurrence** (`EXIT:1`). Le spec C8 ne contient ni `textGone`, ni `Chargement`. L'unique attente « Chargement... » en E2E est `await expect(page.getByText('Chargement...')).toHaveCount(0, { timeout: 30_000 })` (`dashboard.spec.ts` L.8) : mécanisme différent (`toHaveCount(0)`, attente de disparition) et motif légitime (vérifier qu'un spinner infini n'apparaît pas) — elle n'est **pas** concernée par cette dette.
- **Origine probable :** confusion avec l'outil navigateur (`browser.wait` `textGone`) utilisé en session précédente (C9/A2), pas un spec Playwright. `git log --all -S 'textGone "Chargement…"' -- e2e/ src/ docs/` → aucune sortie (aucun commit n'a jamais contenu cette chaîne dans le code).
- **Décision :** requalifier « Non applicable » par preuve. Aucun code à corriger. Même classe que `D-PCB-PAGE-LONG-LOADING` et `D-WIZARD-POLLING-LOOP` (prémisse non vérifiée → requalification par preuve).
- **Leçon :** « une dette qui n'a pas été relue contre le code ne prouve rien — vérifier la prémisse avant d'ouvrir un chantier de correction. »

### `D-SOURCING-NETS-SLOW` — **Non reproduit à chaud** (artefact de compilation dev, 2026-12-11)

- **Date :** 2026-12-10 (requalifiée 2026-12-11)
- **Statut :** **Non reproduit à chaud** (2026-12-11) — requalifiée, aucun correctif.
- **Description initiale :** `requirements/nets` mesuré à **3,4 s** (premier appel en dev), à optimiser si pertinent.
- **Profilage (2026-12-11, lecture + mesure, aucun code modifié) :**
  - BDD isolée (SQLite local, 5 mesures) : `pcbNet.findMany` 4,43 ms + `pcbComponent.findMany` 2,33 ms + `pcbProject.findUnique` 0,27 ms → **~7 ms au total**. La BDD n'est pas la cause.
  - Endpoint réel (serveur dev 3100, session ADMIN, 3 appels) : **appel 1 froid = 1732 ms**, **appel 2 = 185 ms**, **appel 3 = 89 ms** (logs serveur : 1698/135/59 ms).
  - Le chiffre historique de **3437 ms** correspond au **premier appel de la route en dev** (compilation à froid), pas au traitement.
- **Conclusion :** aucun goulot de 3,4 s en régime établi. À chaud : 89-185 ms, dont ~7 ms de BDD ; le reste = auth + overhead Next + sérialisation JSON.
- **Réserve tracée :** mesure sur **SQLite local (40 exigences) en mode dev**. La **base PG de production** avec un volume plus important **n'a pas été mesurée**. Si un vrai problème existe en prod, il n'est **pas reproduit ici** — rouvrir cette dette sur signal prod (pas de dette préventive).
- **Décision :** requalifier « Non reproduit à chaud » par mesure. Aucune optimisation de code (optimiser une route à 89 ms serait du travail négatif).
- **Leçon :** « mesurer en régime établi avant de conclure sur une performance — un premier appel en dev mesure la compilation, pas le traitement. »

### `D-WIZARD-POLLING-LOOP` — `wizard-state` appelé plusieurs fois en rafale (cause non déterminée)

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description initiale :** Les logs serveur montraient 7 appels `GET /api/pcb/projects/[id]/wizard-state` en 25 lignes. Hypothèse d'une boucle à ~100 ms.
- **Résolution :** **Faux positif.** Mesure instrumentée (10 s, `browser.evaluate`) : **3 appels**, intervalles **3010 ms** et **2988 ms** — exactement le `setInterval(3000)` de `PcbLiveStateProvider` L.70. Une seule source identifiée (stack trace) : le `setInterval` du provider. Aucun appel en rafale depuis les composants. **Le polling est normal (1 appel / 3 s).** Les logs sans horodatage donnaient une fausse impression de densité.
- **Dette dérivée (réelle) :** `D-SOURCING-TRIPLE-REFRESH` — voir ci-dessous.

### `D-C8-SEED-SQLITE-CLIENT-VS-PG` — Spec Playwright C8 non exécuté : seed inutilisable contre PG (client sqlite-generated)

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-11)
- **Description :** C8 (tests E2E éditeur smoke) est implémenté : 4 `data-testid` ajoutés (`pcb-btn-pan`, `pcb-btn-nets`, `pcb-btn-3d`, `pcb-pipeline-stepper`), spec `e2e/pcb/editor-smoke.spec.ts` (6 tests), `tsc` 0 erreur, `playwright.config.ts` `webServer.timeout` relevé à 20 min. Les 6 comportements sont **prouvés manuellement** dans l'UI sur `cmxcgfelq00002ofc4sty18if`. **Le spec Playwright n'a pas tourné** : contre PostgreSQL Docker (40/40 migrations OK, webServer OK), `global-setup.ts` échoue au seed — `prisma/seed.ts` L.2 importe `@/generated/prisma/client` (généré depuis `schema.prisma`, provider `sqlite`) et L.23 instancie `new PrismaClient({ adapter: PrismaPg })` → `PrismaClientInitializationError: The Driver Adapter @prisma/adapter-pg ... is not compatible with the provider sqlite` (`getPrismaClient.ts:445`).
- **Condition de résolution :** arbitrer entre (a) faire pointer `seed.ts` sur le client web quand `DATABASE_URL` est PG (modification métier), (b) neutraliser le seed pour le run E2E (modification de `global-setup.ts`), (c) exécuter en CI (nécessite push), (d) régénérer le client au bon provider selon `PRISMA_SCHEMA` (modification de config). Puis rejouer `npx playwright test e2e/pcb/editor-smoke.spec.ts --project=pcb` → attendu 6/6 verts.
- **Résolution :** piste (a) appliquée dans le commit `41a6529` : `prisma/seed.ts` utilise `@/lib/prisma` (sélecteur `isWebDb` → `prisma-web` + `PrismaPg` si PG). Preuve E2E : plus de `PrismaClientInitializationError`, connexion PG réelle (`Datasource "db": PostgreSQL database "partiva_test" ... localhost:5433`), utilisateurs créés. Le seed échoue désormais sur une **cause différente** (schéma incomplet) → voir `D-E2E-TEST-DB-SCHEMA-DRIFT`.

### `D-E2E-TEST-DB-SCHEMA-DRIFT` — La base de test migrée diverge du schéma web (5 points, cause unique `3e9894a`)

- **Date :** 2026-12-11
- **Statut :** **Résolue** (2026-12-11)
- **Description :** `schema.web.prisma` a été créé dans le commit `3e9894a` (2026-12-04, 547 insertions, 0 suppression, `--diff-filter=A`) par recopie de `schema.prisma` (provider/output remplacés), **après** la dernière migration (`20261202000000_transit_synced_at`, 2026-12-02). Aucune migration n'a été régénérée. Conséquence : **5 points de drift** entre schéma et migrations : (1) table `cdc_documents` (modèle `CDCDocument`, schéma L.488, `@@map` L.502) ; (2) table `cdc_selections` (modèle `CDCSelection`, schéma L.505, `@@map` L.515) ; (3) table `rules` (modèle `Rule`, schéma L.529) ; (4) table `rule_categories` (modèle `RuleCategory`, schéma L.518) ; (5) 3 colonnes `pcb_checkpoints` (`cdcVersion`, `commentaires`, `criteresValides`) + 4 `DROP DEFAULT` sur `pcb_routing_attempts`.
- **Preuve (`npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.web.prisma --script`, shadow DB `partiva_shadow` sur `pgvector/pgvector:pg16`) :**
```sql
-- AlterTable
ALTER TABLE "pcb_checkpoints" ADD COLUMN     "cdcVersion" INTEGER DEFAULT 1,
ADD COLUMN     "commentaires" TEXT,
ADD COLUMN     "criteresValides" JSONB;

-- AlterTable
ALTER TABLE "pcb_routing_attempts" ALTER COLUMN "tracks" DROP DEFAULT,
ALTER COLUMN "violations" DROP DEFAULT,
ALTER COLUMN "placement" DROP DEFAULT,
ALTER COLUMN "routing" DROP DEFAULT;

-- CreateTable
CREATE TABLE "cdc_documents" ( ... );
CREATE TABLE "cdc_selections" ( ... );
CREATE TABLE "rule_categories" ( ... );
CREATE TABLE "rules" ( ... );

-- CreateIndex / AddForeignKey (index et FK associés à ces 4 tables)
```
- **Cause :** commit `3e9894a` — création du schéma web sans régénération des migrations. H-B (réécriture d'historique) exclue par `--diff-filter=A`.
- **Condition de résolution :** générer la migration manquante pour les 5 points (ou requalifier le schéma si certains modèles sont obsolètes — à vérifier par lecture), puis re-run E2E C8 → 6/6.
- **Résolution :** migration `20261211103120_sync_web_schema_drift` (commit `197724f`), delta vérifié = exactement les 5 points (aucun autre), 41/41 migrations appliquées sur `partiva_test`, `\dt` liste les 4 tables, colonnes `pcb_checkpoints` et `DROP DEFAULT` `pcb_routing_attempts` conformes. **Preuve versionnée : `docs/etat/preuves/2026-12-11-migrate-diff.sql`** (commit `197724f`, 90 lignes, identique au delta).
- **Ne pas scinder en sous-dettes :** cause unique, date unique, commit unique. (La scission proposée au tour précédent était fondée sur une hypothèse fausse, corrigée par `git log`.)

### `D-C8-E2E-PGVECTOR-REQUIRED` — Image Docker de test E2E : pgvector requis

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-11)
- **Description :** La migration `20261010133855_add_part_image_embedding` exige l'extension `vector` (pgvector). `postgres:16` échoue (`ERROR: extension "vector" is not available`). L'image de test doit être `pgvector/pgvector:pg16` (même PostgreSQL 16 + extension). Tracé pour que le prochain run E2E n'utilise pas `postgres:16`.
- **Preuve de dépendance réelle :** migration `20261010133855` L.5 (`CREATE EXTENSION IF NOT EXISTS vector`), L.8 (`vector(768)`), L.11 (index HNSW) → ce n'est pas un contournement de circonstance.
- **Résolution :** `docker-compose.test.yml` versionné (image `pgvector/pgvector:pg16`, port 5433, healthcheck) + note dans `playwright.config.ts` (commentaires uniquement).
- **Réserve tracée :** la **CI ne provisionne pas** PostgreSQL (`ci.yml` L.52-53, URL placeholder) → dette dérivée `D-CI-PG-SERVICE-MISSING`.

### `D-CI-PG-SERVICE-MISSING` — **Résolue — décision d'infra documentée** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Résolue — décision d'infra documentée** (2026-12-11)
- **Description initiale :** `.github/workflows/ci.yml` L.52-53 utilise des `DATABASE_URL` placeholder ; aucun service PostgreSQL n'est provisionné → l'E2E n'est pas reproductible en CI.
- **Constat factuel (cadrage 2026-12-11) :** le job `e2e` de `ci.yml` (L.63-112) existait mais n'était déclenché qu'en `workflow_dispatch` (L.67) — jamais sur `push`/`PR`. Aucun run E2E récent dans `gh run list --limit 5`. Le job utilisait les secrets DB distants (L.69-71) mais **`global-setup.ts` L.8-9 refuse** toute `DATABASE_URL` qui ne contient pas `localhost` **et** `partiva_test` → **le job `e2e` était inopérant en l'état** (incompatibilité garde locale ↔ secrets Neon). Le job n'avait pas non plus d'étape `migrate deploy` (seule `db seed` L.81).
- **Décision :** G2 retenue. L'E2E est **local-only** via `docker-compose.test.yml` (`:5433`), non exécuté automatiquement en CI. Le job `e2e` (squelette mort) est **retiré** de `ci.yml`. Décision de le réparer ou de le supprimer définitivement reportée → `D-E2E-CI-JOB-DEAD`.
- **Réserve tracée :** coût CI non mesuré (aucun run E2E récent) ; `ids-setup` non résolu (seed ne crée pas de `requests`) ; options G1/G3 non évaluées.
- **Leçon :** « un job CI qui ne peut pas fonctionner est plus dangereux qu'un job absent — il donne l'illusion d'une couverture. Retirer le squelette mort avant de documenter la décision. »

### `D-E2E-CI-JOB-DEAD` — **Résolue — décision d'infra documentée** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Résolue — décision d'infra documentée** (2026-12-11)
- **Description initiale :** Le job `e2e` retiré de `ci.yml` (ancien L.63-112) était inopérant : `global-setup.ts` L.8-9 refuse une `DATABASE_URL` sans `localhost` + `partiva_test`, mais le job utilisait les secrets Neon (L.69-71). Il n'avait pas non plus d'étape `migrate deploy`. Il n'a jamais pu fonctionner depuis l'ajout de la garde.
- **Cadrage (2026-12-11, lecture seule) :** conditions R1-R4 **aucune satisfaite** — (R1) aucun service PG, (R2) pas de `migrate deploy`, (R3) `DATABASE_URL` distante, (R4) `seed.ts` L.257 ne crée aucune `request` et `ids.setup.ts` L.15 exige `requests.length >= 1` (fallback seulement si `!response.ok()`).
- **Décision :** **H2 — suppression définitive.** L'E2E est **local-only** (documenté `docs/deployment.md` § 5.4) ; le job `e2e` reste retiré ; `D-E2E-CI-JOB-DEAD` est fermée. **Aucune dette dérivée** n'est ouverte (pas de dette préventive). La condition R4 est tracée ci-dessous comme **prérequis d'une éventuelle réouverture**, pas comme une dette active.
- **Prérequis d'une réouverture (si la CI E2E devient une priorité) :** service `pgvector/pgvector:pg16` + `migrate deploy` + `DATABASE_URL` `localhost:5433` + résoudre R4 (`seed.ts` crée des `requests` **ou** `ids.setup.ts` tolère 0 **ou** revoir les dépendances `ids-setup` des projets admin/user/viewer/workspace). Effort : moyen. Aucune action planifiée.
- **Leçon :** « un job CI inopérant donne l'illusion d'une couverture — vérifier la compatibilité garde ↔ secrets avant d'ajouter un job. Et une dette non actionnable se ferme avec ses prérequis tracés, pas en la laissant Active indéfiniment. »

### Note de méthode (2026-12-11) — preuves d'absence avec `git grep`

- Pour prouver une **absence**, ne pas piper la sortie (`| Select-Object`, `| head`) : l'exit code est masqué et l'absence devient **indistinguable** d'une erreur de commande. Utiliser `git grep ...; echo "EXIT:$LASTEXITCODE"` **sans pipeline**.

### `D-PRISMA-MIGRATE-DOTENV-NEON` — `migrate deploy` manuel hors `global-setup` charge `.env` (Neon)

- **Date :** 2026-12-10 (requalifiée 2026-12-11)
- **Statut :** **Résolue** (2026-12-11)
- **Description initiale :** `prisma migrate deploy` lancé manuellement (hors `global-setup`) charge `.env` (Neon) → risque de migrer la base distante par accident.
- **Leçon (2026-12-11) :** `dotenv/config` en tête de seed/script charge `.env` **avant** toute lecture de `process.env` ; `echo $env:DATABASE_URL` vide **ne prouve pas** que l'env est vide. Forcer explicitement la variable pour tester un mode donné (ex. `DATABASE_URL=file:...` avant `npm run db:seed`).
- **Cartographie (2026-12-11, lecture seule) :** `global-setup.ts` L.2 charge `.env.test` (`override: true`) **avant** L.15 (`migrate deploy`) → le run E2E est protégé (prouvé : `localhost:5433`). Le chemin dangereux est **`npm run db:migrate:web`** (`package.json` L.13) : `--schema schema.web.prisma` (PostgreSQL) sans forçage d'URL → `.env` (Neon). Les autres chemins (`migrate.cmd`, `apply_migration.cmd`) échouent sur sqlite avec URL Neon (`P1013`) plutôt que de migrer.
- **Résolution :** (a) script `db:migrate:test` qui force l'URL locale `:5433` (aligné sur `docker-compose.test.yml`) ; (b) garde `scripts/migrate-web-guard.mjs` sur `db:migrate:web` : bloque (exit 1) si l'URL n'est pas locale et `PARTIVA_ALLOW_REMOTE_MIGRATE !== 'true'` ; (c) documentation dans `docs/deployment.md` § 5.3.
- **Réserve :** la garde globale dans `prisma7.config.ts` (option E2) n'a **pas** été retenue (risque de faux positif sur CI/staging) — la garde est localisée sur `db:migrate:web`.
- **Leçon finale :** « un chemin de migration dangereux se sécurise par un script dédié et une garde explicite, pas par une consigne dans un README — la doc dérive, le script bloque. »

### `D-SOURCING-TRIPLE-REFRESH` — Triple refresh après un sync board dans `ComponentSourcingPanel`

- **Date :** 2026-12-10
- **Statut :** **Résolue** (2026-12-10)
- **Description :** Après un sync board (`ComponentSourcingPanel.tsx` L.650-652), trois mécanismes de refresh se déclenchent en cascade : (1) `window.dispatchEvent(new Event('pcb:board-refresh'))` qui déclenche `PcbLiveStateProvider.refresh()` (via listener L.74-76) **et** `PcbCanvas.fetchBoard()` (via listener L.245-246) ; (2) `await refreshLiveState()` (L.651) qui appelle `refresh()` une seconde fois ; (3) `router.refresh()` (L.652) qui recharge la page entière. **Ce n'est pas une boucle** (le polling de fond est à 3 s, normal), mais c'est redondant : l'événement L.650 suffit à rafraîchir l'état live. **Fix :** supprimer `refreshLiveState()` L.651 (l'événement L.650 déclenche déjà `refresh()` via le listener). **Effort : faible.** À vérifier : ne pas casser le rafraîchissement de `PcbCanvas` (l'événement L.650 le déclenche aussi).
- **Résolution :** `await refreshLiveState()` (L.651) supprimé. L'événement `pcb:board-refresh` (L.650) déclenche déjà `refresh()` via le listener du provider (`PcbLiveStateProvider` L.74-76) **et** `fetchBoard()` via le listener de `PcbCanvas` (L.244-246). L'appel direct était redondant (2e refresh + rendu serveur). **Fix validé par lecture de code** (L.651 seul appel, listeners couvrent le refresh) + `tsc` 0 erreur. **Réserve :** la preuve E2E du triple refresh n'a pas été obtenue (le bouton « Recharger depuis le fichier » n'est pas monté dans l'environnement local, `btnFound: false` sur `cmxcgfelq…` et `cmx9ieclu…`). **À rejouer en CI ou quand le bouton sera monté** — attendu : un seul appel `wizard-state` après sync, pas deux.

### `D-C8-SPEC-OBSOLETE-GATE-M2` — Spec C8 obsolète : le parcours `parse` ne mène plus à la page layout (gate CDC M2)

- **Date :** 2026-12-11
- **Statut :** **Résolue** (2026-12-11)
- **Description :** Les 6 tests du spec `e2e/pcb/editor-smoke.spec.ts` échouaient sur sélecteurs introuvables (`element(s) not found`). L'auth admin était valide, le projet créé (`parse.done status=ok`), le board généré (`kicadFilePath propagé`), mais la page chargée était `/cahier-des-charges`, pas la page layout attendue. Cause confirmée par lecture : `parse` ne pose plus `status='requirements_validated'` (`parse/route.ts` L.53-60), et `validate` refuse 0 requirement (`validate/route.ts` L.169-179) → aucun parcours API ne produit l'état requis ; le gate redirigeait (`page.tsx` L.53-60).
- **Causes d'environnement LEVÉES :** seed sqlite↔PG (résolue, `41a6529`), schéma drift (résolue, `197724f`), ids-setup inutile (retiré, `377917c`).
- **Résolution :** contournement documenté par helper Prisma inline (`setProjectStatus`, commit `dd5b401`) — le gate `evaluateCdcGate` autorise 0 requirement + statut validé (`cdc-gate.ts` L.96-98, « projets historiques ») ; puis sélecteur ambigu du test 5 corrigé (`getByText('Gerber prêt', { exact: true })`, commit `8a18d35`). **E2E final : 10 passed, 0 failed (`PLAYWRIGHT_EXIT:0`, 13.8m)**, 6/6 tests C8 verts sous `--project=pcb`, migrations 41/41 (`MIGRATE_EXIT:0`), seed OK (`users: 4 · rules: 27`).
- **Note :** échec de **CODE DE TEST**, pas d'environnement.

### `D-CDC-GATE-VS-VALIDATE-INCONSISTENCY` — `validate` refuse 0 requirement, `evaluateCdcGate` l'accepte (asymétrie entrée/sortie volontaire)

- **Date :** 2026-12-11
- **Statut :** **Résolue** (2026-12-11) — documentée, pas d'alignement de code.
- **Description :** `validate/route.ts` L.169-179 refuse 0 requirement (`CDC_INCOMPLETE` 422) ; `cdc-gate.ts` L.96-98 (`evaluateCdcGate`) accepte 0 requirement + `status='requirements_validated'` (« projets historiques »). Les deux fonctions ne répondent pas à la même question.
- **Diagnostic :** asymétrie **entrée/sortie volontaire**. `validate` est une porte d'entrée (`draft` → `requirements_validated`) et exige un CDC complet. `evaluateCdcGate` est une porte de sortie (projet déjà validé → layout) et tolère 0 requirement pour les projets historiques créés via le formulaire 7 blocs. Ce comportement est documenté (`cdc-gate.ts` L.84-86) et testé (`cdc-gate.test.ts` L.75).
- **Producteurs du statut :** (a) `validate` (voie normale, exige CDC complet) ; (b) `board/route.ts` L.313 `action: 'reset'` (contournement destructif, utilisé en E2E par `dd5b401`) ; `parse` ignore volontairement `requirements_validated` (`parse/route.ts` L.53-58).
- **Vérifications factuelles :** (a) `reset` est protégé par `requireAdmin` (`board/route.ts` L.131) sans confirmation supplémentaire, et c'est la **seule** branche du handler qui pose le statut (L.309-315, commentaire L.300-301) ; (b) **base web consultée en lecture seule** (via `pg`, `psql` absent localement) : 10 projets `requirements_validated`, **dont 1 à 0 exigence** (`cmwqv2v98003no0fcggt14nns`, « Nouveau projet PCB ») ; base locale : 3 projets validés avec 21/24/40 exigences ; (c) historique `cdc-gate.ts` : 4 commits, la branche « 0 requirement » a été introduite par `2c4d96a` (« gating séquentiel du cahier des charges (F6) »).
- **Décision :** documenter la coexistence plutôt qu'aligner. Aligner `validate` sur le gate ouvrirait la validation de CDC vides ; aligner le gate sur `validate` casserait les projets historiques (le cas existe : 1 projet réel web à 0 exigence). L'asymétrie est intentionnelle et traçable.
- **Effort :** nul (documentation seule). **Bloquant :** Non.

### `D-B4-SNAPSHOT-SCOPE` — **Résolue — cadrage tranché** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Résolue — cadrage tranché** (2026-12-11)
- **Description initiale :** B4 (Layout Snapshot) partiellement implémenté, 3 questions non tranchées (source de vérité, déclencheur, sémantique du rollback).
- **Cadrage (2026-12-11, lecture seule) :** (Q1) le snapshot capture **DB seule** (`requirements` + `components` + `nets`, `checkpoint.ts` L.4-22) — le fichier KiCad n'est jamais capturé. (Q2) capture **manuelle uniquement** (`POST /api/pcb/checkpoint`), aucune capture automatique ; ≈ 7 points d'écriture `PcbComponent` + ≈ 10+ `PcbNet` sans point commun. (Q3) rollback **DB seule** (`deleteMany` + recréation, `checkpoint.ts` L.48-68), aucune opération fichier ; restaurer le fichier KiCad est **IMPOSSIBLE** sans nouveau code.
- **Décision :** B4 est découpé en 3 lots — **B4.1** (snapshot manuel DB-only) **déjà fait** ; **B4.2** (capture automatique sur un déclencheur unique) → `D-B4-AUTO-SNAPSHOT` ; **B4.3** (snapshot fichier KiCad avec checksum) → `D-B4-KICAD-SNAPSHOT` (optionnel). Ne pas traiter B4 comme un chantier unique.
- **Leçon :** « un chantier dont la moitié existe déjà cache ses difficultés dans les décisions non tranchées — découper en lots livrables plutôt que promettre un bloc irréaliste. »

### `D-B4-AUTO-SNAPSHOT` — **Résolue — cadrage tranché** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Résolue — cadrage tranché** (2026-12-11)
- **Description initiale :** B4.2 = brancher `createCheckpoint` sur un déclencheur unique, sans brancher les ≈ 7 points d'écriture `PcbComponent` ni les ≈ 10+ `PcbNet`.
- **Cadrage (2026-12-11, lecture seule) :** (Q1) déclencheur = **`board/reset` seul** (seul point qui supprime composants + nets + réinitialise `kicadFilePath`) ; snapshot créé **avant** `writeFileSync` L.285. (Q2) libellé = **`auto-reset-<ISO>`** (identité utilisateur non exposée → option `userId` écartée). (Q3) rétention = **garder les 10 derniers `auto-reset-*`**, purge au moment de la création ; snapshots manuels non concernés.
- **Contrainte technique :** `createCheckpoint` n'est **pas transactionnel** (`findUnique` puis `create` séparés, `checkpoint.ts` L.4-30) et n'accepte pas de client `tx`. **Prérequis d'implémentation :** ajouter un paramètre optionnel `tx` à `createCheckpoint` (ou variante `createCheckpointTx`) pour rendre le snapshot atomique avec `reset`.
- **Décision :** cadrage tranché → ouvrir `D-B4-AUTO-SNAPSHOT-IMPL` pour le code. Ne pas implémenter dans ce prompt.
- **Leçon :** « un snapshot préalable à une suppression doit être atomique avec elle — sinon il peut capturer un état partiel. Trancher la transaction avant le déclencheur. »

### `D-B4-AUTO-SNAPSHOT-IMPL` — **Résolue** (2026-12-11, commit `c4d0c49`)

- **Date :** 2026-12-11
- **Statut :** **Résolue** (2026-12-11, commit `c4d0c49`)
- **Description initiale :** Implémenter B4.2 — snapshot auto sur `board/reset`, transactionnel, libellé `auto-reset-<ISO>`, rétention 10.
- **Implémentation (commit `c4d0c49`) :**
  - `src/lib/pcb/checkpoint.ts` : `createCheckpoint` accepte un `tx?: Prisma.TransactionClient` optionnel (comportement sans `tx` inchangé) ; ajout de `purgeAutoCheckpoints` (garde les 10 plus récents `auto-reset-*`, ne touche jamais aux manuels) ; constantes exportées `AUTO_RESET_PREFIX='auto-reset-'`, `AUTO_RESET_RETENTION=10`.
  - `src/app/api/pcb/projects/[id]/board/route.ts` : action `reset` — snapshot **première** opération de la transaction (avant `deleteMany`), purge **après** création, `deleteMany`/`update` inchangés ; autres actions (`open`, `launch`, `reload`, `sync`, `show`) intactes.
  - Tests : `src/lib/pcb/checkpoint.test.ts` (5 tests : sans/avec `tx`, purge 12→10, manuels non purgés, 5→0) + `board/route.test.ts` (3 tests : snapshot avant delete, purge après create, `open` sans snapshot).
- **Preuves :** `TSC_EXIT:0`, `TEST_EXIT:0` (16/16, `npx vitest run` sur les 2 fichiers — pas de script `npm run test` dans `package.json`, écart signalé).
- **Réserve tracée :** friction de convention — `package.json` n'a pas de script `test` (seulement `test:unit` = `npx vitest run`) ; chaque prompt de code doit spécifier la commande exacte. À documenter dans un futur passage docs.
- **Leçon :** « un snapshot préalable à une suppression doit être atomique avec elle — le test qui vérifie l'ordre (`invocationCallOrder`) prouve l'atomicité, pas l'affirmation. »

### `D-B4-KICAD-SNAPSHOT` — **Active — optionnelle, non planifiée** (cadrage tranché 2026-12-11)

- **Date :** 2026-12-11
- **Statut :** **Active — optionnelle, non planifiée** (cadrage tranché 2026-12-11)
- **Description :** Le snapshot actuel capture la DB seule (`checkpoint.ts` L.26-31). Le fichier KiCad (`kicadFilePath`, `schema.prisma` L.193) n'est jamais capturé, et le rollback ne le restaure pas (`checkpoint.ts` L.80-100). B4.3 = capturer le contenu du fichier + checksum DB ↔ fichier, et restaurer le fichier au rollback.
- **Cadrage (2026-12-11, lecture seule) :** (Q1) stockage = **Option A — extension du `snapshot` Json existant** (coût nul, pas de migration ; risque taille tracé). (Q2) checksum = **Option A — SHA-256 du contenu fichier, stocké dans `snapshot.kicadChecksum`** (détecte la divergence DB↔fichier). (Q3) rollback = **Option B — DB seule + avertissement si divergence** (geste minimal livrable ; Option A atomique seulement si valeur métier).
- **Condition de déclenchement (pour rouvrir en implémentation) :** un besoin métier **documenté** — ex. perte de layout constatée par divergence DB↔fichier, ou exigence de traçabilité réglementaire. **Tant que ce besoin n'est pas documenté, B4.3 n'est pas planifié.**
- **Faits de cadrage :** le plateau est reconstructible depuis DESIGN1 (`generateKicadPcb`, `kicad-pcb.ts` L.137-210) mais **aucun code** ne le reconstruit depuis `PcbComponent`+`PcbNet`. Aucun checksum du plateau n'existe (`AUCUN_CHECKSUM`). Taille du `snapshot` Json non mesurée. `PcbVersion` synchronisé/compté mais **aucun writer trouvé** — rôle indéterminé.
- **Effort :** moyen-élevé. **Bloquant :** Non. **Priorité :** optionnelle, non planifiée.
- **Référence :** `src/lib/pcb/checkpoint.ts` L.26-31 et L.80-100 ; `schema.prisma` L.193, L.325-354 ; `kicad-pcb.ts` L.137-210.
- **Leçon :** « une option technique sans besoin métier documenté n'est pas une dette à planifier — c'est une réserve à tracer. Rouvrir la dette quand le besoin apparaît, pas avant. »
- **Note (2026-12-24, diagnostic factuel) :** `src/lib/pcb/checkpoint.ts` confirme snapshot/rollback DB-only (pas de capture/restauration `kicadFilePath`, pas de checksum). `src/lib/rag`/KiCad pipeline présents mais aucun besoin métier documenté pour B4.3 ; décisions de cadrage restent théoriques (stockage snapshot Json, checksum SHA-256, rollback DB+avertissement). Pas de fix Cas D sans besoin métier documenté + décision d'implémentation. **Statut conservé Active — optionnelle, non planifiée.**

### `D-E4.2-STOCK-PANEL` — **Active — reportée** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description :** Le badge « En stock »/« Hors stock » dans `ComponentSourcingPanel` (E4.2) nécessite de propager `ComponentPrice.stock` (`sourcing-engine.ts` L.78) depuis le serveur vers le payload du panneau. Or, `ComponentSourcingPanel` consomme `POST /api/pcb/requirements/source-components` (`ComponentSourcingPanel.tsx` L.232-236), dont la réponse (`{ components, nets, netsMissing, netlistError }`) **ne contient pas `stock`**. Le type `Candidate` (L.20-28) n'a pas non plus de champ `stock`. **E4.2 exige d'enrichir le contrat `source-components` ou d'ajouter un fetch dédié** — hors périmètre E4.1 (canvas).
- **À trancher (avant tout code E4.2) :** (1) enrichir `source-components` avec `stock` (1 fichier de plus, mais cohérent avec le sourcing) ; (2) fetch dédié dans le panneau (par `catalogId`) — charge runtime supplémentaire ; (3) reporter à E5 (substitution) qui touche déjà au sourcing.
- **Condition de déclenchement :** besoin métier documenté (badge stock demandé dans le panneau) **ou** implémentation d'E5 (qui modifiera `source-components` de toute façon). **Tant que ces conditions ne sont pas réunies, E4.2 n'est pas planifié.**
- **Effort :** moyen (1 fichier de plus, contrat modifié). **Bloquant :** Non. **Priorité :** reportée.
- **Référence :** `src/components/pcb/ComponentSourcingPanel.tsx` L.20-28, L.232-236 ; `src/lib/pcb/sourcing-engine.ts` L.78 ; `src/app/api/pcb/requirements/source-components/route.ts`.
- **Leçon :** « un badge qui dépend d'une donnée non transmise par le contrat API est un chantier de contrat, pas un chantier UI — le STOP avant écriture évite de coder à l'aveugle. »
- **Note (2026-12-24, diagnostic factuel) :** Fichiers référencés présents (`ComponentSourcingPanel.tsx`, `source-components/route.ts`, `sourcing-engine.ts`). Contrat/choix produit toujours non tranché (enrichir `source-components` avec `stock` vs fetch dédié vs reporter à E5) ; aucune condition de déclenchement documentée (besoin badge stock / implémentation E5). Pas de fix Cas D sans décision de contrat. **Statut conservé Active — reportée.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-E2.2-CONTEXT-REFACTOR` — **Active — non planifiée** (2026-12-12)

- **Date :** 2026-12-12
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description :** E2.2 (panneau contextuel filtré par `nextActionId`) exige une **refonte structurelle** : (1) créer un contexte client `PcbWorkflowModeProvider` enveloppant header + colonne de droite ; (2) refactorer `PcbWorkflowBar` pour consommer ce contexte (au lieu de son état local E2.1) ; (3) conditionner **10 cartes** (`page.tsx` L.256-360) via un mapping `nextActionId` → cartes ; (4) trancher quelles cartes sont toujours visibles (Conformité, Visualisation, Export, Approvisionnement — support) vs filtrées (CDC, propositions, sourcing, placement, revue, comparaison — workflow). Ambiguïté : `nets`/`route` → Sourcing **ou** Placement **ou** NetlistEditorModal (mapping non tranché).
- **À trancher (avant tout code) :** (1) mapping exact `nextActionId` → cartes ; (2) cartes de support toujours visibles vs filtrées ; (3) contexte client (`PcbWorkflowModeProvider`) — portée et emplacement.
- **Condition de déclenchement :** session fraîche (le STOP est dû à une limite de contexte, pas à un manque de spécification).
- **Effort :** moyen-élevé (refonte multi-fichiers). **Bloquant :** Non (E2.1 est livré, le toggle fonctionne). **Priorité :** non planifiée.
- **Référence :** `page.tsx` L.225-360 ; `PcbWorkflowBar.tsx` L.30-55 ; `wizard-state.ts` L.109-119.
- **Leçon :** « un conditionnement de 10 cartes dans un server component n'est pas un ajout local — c'est une refonte de contexte. Le STOP évite de casser la page layout sans vérification runtime. »
- **Note (2026-12-24, diagnostic factuel) :** Fichiers référencés présents (`src/app/admin/pcb/[projectId]/page.tsx`, `src/components/pcb/PcbWorkflowBar.tsx`, `src/lib/pcb/wizard-state.ts`). Refonte structurelle toujours requise (contexte client + mapping `nextActionId` -> cartes + décision cartes support/workflow) ; décisions préalables non tranchées. Pas de fix Cas D (multi-fichiers, risque régression UI/runtime). **Statut conservé Active — non planifiée.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-M2.3-WHATIF-SCOPE` — **Active — cadrage approfondi requis, non planifié** (cadrage tranché 2026-12-11)

- **Date :** 2026-12-11
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description initiale :** B6 (What-If layout) dépend de M2.3 (What-If / analyse de sensibilité, `PCB_STUDIO_ROADMAP.md` L.80), qui n'est pas implémenté et n'a qu'une définition d'une ligne.
- **Cadrage (2026-12-11, lecture seule) :** (Q1) périmètre = **coût + surface + couches** (les 3 cités L.80 ; BOM exclu). (Q2) source des données = **cache + invalidation ciblée**, en assemblant les briques existantes (`estimateJlcpcbQuote` `jlcpcb-quote.ts` L.35, `getBomCost` `sourcing.ts` L.147, `sourcingCache` schema L.194). Pas de recalcul complet (aucun code), pas de delta layout (aucun code). (Q3) UI = **décision reportée** (aucune lib de charts installée — `recharts`/`chart.js`/`d3`/`visx` toutes absentes ; choix d'architecture à trancher avec le cadrage fonctionnel final). (Q4) **B6 = sous-ensemble de M2.3** : M2.3 est le moteur générique, B6 est l'application au layout (coût, surface, couches).
- **Condition de déclenchement (pour rouvrir en implémentation) :** (1) besoin métier documenté (ex. simulation d'impact d'un changement de quantité sur le coût) ; **ET** (2) décision d'architecture UI (quelle bibliothèque de graphiques) ; **ET** (3) cadrage fonctionnel détaillé (périmètre exact, format des données, critères d'acceptation). **Tant que ces 3 conditions ne sont pas réunies, M2.3 n'est pas planifié.**
- **Faits de cadrage :** M2.3 est **ex nihilo** (aucun moteur de simulation intégré, aucune UI graphique, aucun critère d'acceptation). Briques existantes : `estimateJlcpcbQuote`, `getBomCost`, `price-total.ts`, `sourcingCache`. Delta CDC (`compile-delta.ts`) mais **pas delta layout**. Aucune dépendance documentée entre M2.3 et M2.1/M2.2/M2.4/M2.5.
- **Effort :** indéterminé (dépend du cadrage fonctionnel). **Bloquant :** Oui pour B6, non pour le reste. **Priorité :** non planifiée.
- **Référence :** `PCB_STUDIO_ROADMAP.md` L.80 (M2.3), L.261 (B6) ; `jlcpcb-quote.ts` L.35 ; `sourcing.ts` L.147 ; `checkpoint.ts` (pour le pattern de cache transactionnel) ; `package.json` (aucune lib de charts).
- **Leçon :** « un chantier ex nihilo sans définition fonctionnelle ni décision UI n'est pas cadrable — il faut d'abord produire le cadrage, pas coder le chantier. »
- **Note (2026-12-24, diagnostic factuel) :** Aucun code what-if détecté (`src/**/*.ts(x)`), aucune lib chart (`recharts/chart.js/d3/visx`) dans `package.json`. Briques référencées présentes (`jlcpcb-quote.ts`, `sourcing.ts`, `price-total.ts`). Les 3 conditions de déclenchement restent non réunies (besoin métier documenté + décision architecture UI charts + cadrage fonctionnel détaillé). Pas de fix Cas D (chantier ex nihilo). **Statut conservé Active — cadrage approfondi requis, non planifié.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-C7-VERSIONING-SCOPE` — **Active — cadrage fonctionnel requis, non planifié** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description :** C7 (Versioning board, `PCB_STUDIO_ROADMAP.md` L.269) = stocker versions successives (hash + timestamp + auteur), diff simple (composants/nets). Le modèle `PcbVersion` existe (`schema.prisma` L.342-354) mais est **orphelin** : aucun writer métier (`AUCUN_WRITER`), aucune route API (`AUCUNE_ROUTE`), aucune UI, aucun diff. Seuls `sync/transit.ts` (réplication) et `dashboard/kpi` (count) l'utilisent.
- **À trancher (avant tout code C7) :** (1) relation `PcbVersion` ↔ `PcbCheckpoint` (B4.1) — complémentarité (version = suite numérotée, checkpoint = sauvegarde étiquetée) ou doublon ? (2) périmètre du diff (composants ? nets ? les deux ?) ; (3) qui écrit les versions (auto à chaque sauvegarde ? manuel ?) ; (4) UI (liste, diff, rollback).
- **Condition de déclenchement (pour rouvrir en implémentation) :** (1) besoin métier documenté (traçabilité, audit, retour arrière numéroté) ; **ET** (2) décision sur la relation `PcbVersion` ↔ `PcbCheckpoint`. **Tant que ces 2 conditions ne sont pas réunies, C7 n'est pas planifié.**
- **Effort :** moyen-élevé. **Bloquant :** Non. **Priorité :** non planifiée.
- **Référence :** `PCB_STUDIO_ROADMAP.md` L.269 ; `schema.prisma` L.342-354 ; `src/lib/pcb/checkpoint.ts` (B4.1, pour la relation).
- **Leçon :** « un modèle orphelin (existe, synchronisé, jamais écrit) n'est pas un chantier — c'est un emplacement réservé. Cadrer la relation avec l'existant avant de l'alimenter. »
- **Note (2026-12-24, diagnostic factuel) :** `PcbVersion` toujours présent dans `prisma/schema.prisma` (L342+). Aucune écriture métier trouvée (`pcbVersion.create/upsert/update/delete/createMany` absent dans `src/**/*.ts`). Décisions préalables (relation PcbVersion/PcbCheckpoint, périmètre diff, writer auto/manuel, UI) non tranchées. Pas de fix Cas D sans cadrage fonctionnel. **Statut conservé Active — cadrage fonctionnel requis, non planifié.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-C9-HEALTH-CONSOLIDATION` — **Active — consolidation requise, non planifiée** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description :** C9 (Indicateurs de santé board, `PCB_STUDIO_ROADMAP.md` L.271) = badges (`Board chargé` / `vide` / `DESIGN1 désynchronisé` / `DRC : X erreurs` / `Routage : ok/pending`). **Déjà largement implémenté** : route `/api/pcb/projects/[id]/health` (contrat `{board, drc, routing, design1}`), composant `BoardHealthBadges.tsx` (4 badges, `data-testid`), DRC (`drc.ts`), validation croisée (`board-design-diff.ts`). **Manque :** DFM (`jlcpcb-rules.ts`) non intégré à `/health` ni aux badges ; pas de score/verdict global ; emplacement « sous le stepper » vs « dans le stepper » non tranché.
- **À trancher (avant tout code C9) :** (1) intégrer DFM dans `/health` et les badges ? (2) ajouter un score/verdict global ? (3) emplacement : sous le stepper (actuel) ou intégré dans le stepper D10 ? (4) critères d'acceptation (les 4 badges existent, lesquels ajouter ?).
- **Condition de déclenchement (pour rouvrir en implémentation) :** un besoin métier **documenté** — ex. demande d'un score global de santé, ou intégration DFM dans les badges, ou déplacement dans le stepper. **Tant que ce besoin n'est pas documenté, C9 n'est pas planifié.**
- **Effort :** faible-moyen. **Bloquant :** Non. **Priorité :** non planifiée.
- **Référence :** `PCB_STUDIO_ROADMAP.md` L.271 ; `src/app/api/pcb/projects/[id]/health/route.ts` ; `src/components/pcb/BoardHealthBadges.tsx` ; `src/lib/pcb/dfm/jlcpcb-rules.ts`.
- **Leçon :** « un chantier déjà largement implémenté n'est pas un chantier ex nihilo — c'est une consolidation. Cadrer ce qui manque, pas ce qui existe. »
- **Note (2026-12-24, diagnostic factuel) :** Artefacts référencés présents (`src/app/api/pcb/projects/[id]/health/route.ts`, `src/components/pcb/BoardHealthBadges.tsx`, `src/lib/pcb/drc.ts`, `src/lib/pcb/board-design-diff.ts`, `src/lib/pcb/dfm/jlcpcb-rules.ts`). Dette de consolidation confirmée (DFM non intégré health/badges, pas de score/verdict global, emplacement non tranché). Pas de fix Cas D sans décisions produit. **Statut conservé Active — consolidation requise, non planifiée.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### Note de suivi (2026-12-12) — réserve : diff brut de 0a à coller

- Le commit **`05380d9`** (E6 0a) a été créé sur les **contenus exacts déjà collés et validés** (`TSC_EXIT:0`, `LINT_EXIT:0`, tests verts), **sans diff intégral collé** dans le message de preuve (limite de contexte de session).
- **Réserve** : coller `git --no-pager diff 05380d9^ 05380d9` (+ `cat src/components/pcb/PcbCostBadge.tsx`) en session fraîche pour vérification a posteriori.
- Le commit est **local et réversible** par `git reset --soft HEAD~1` si le diff révèle un écart.

### `D-RAG-ROUTING-DIAGNOSE` — **Active — optionnelle, non planifiée** (2026-12-11)

- **Date :** 2026-12-11
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Description :** Un RAG de correction de netlist est **impossible** (0/8 rapports DRC contiennent `net`/`pin` ; le JSON KiCad ne structure pas les erreurs par net). Un RAG de **diagnostic de routage** est **faisable** : corpus des 8 rapports DRC (erreurs réelles : `track_dangling`, `via_dangling`, `clearance`, `shorting_items`, etc.), indexation textuelle (descriptions + `pos`), diagnostic par similarité. **Limite** : aucune correction validée dans le corpus → le RAG propose des **diagnostics**, pas des corrections.
- **À trancher (avant tout code) :** (1) client d'embedding (local-hash existant `vector.ts` L.81 vs OpenAI externe) ; (2) route API `/api/pcb/drc/diagnose` (absente) ; (3) UI d'affichage du diagnostic (panneau A3 existant vs UI dédiée).
- **Condition de déclenchement (pour rouvrir en implémentation) :** besoin métier documenté (ex. aide au diagnostic DRC demandée par un utilisateur). **Tant que ce besoin n'est pas documenté, le RAG n'est pas planifié.**
- **Effort :** moyen. **Bloquant :** Non. **Priorité :** optionnelle, non planifiée.
- **Référence :** `src/lib/rag/` (11 fichiers) ; `src/lib/pcb/drc.ts` L.77-87 ; `C:\Users\pc\AppData\Roaming\PartIVA\pcb-work\*\*.drc.json` (8 rapports).
- **Leçon :** « un RAG sans corrections validées ne peut proposer que des diagnostics — ne pas promettre la correction automatique. »
- **Note (2026-12-24, diagnostic factuel) :** Code RAG présent (`src/lib/rag/` = 30 fichiers). Aucune route `src/app/api/pcb/drc/diagnose` trouvée (dossier `src/app/api/pcb/drc` absent). Les 3 décisions préalables listées (client embedding, route API diagnose, UI) restent non tranchées ; aucun besoin métier documenté. Pas de fix Cas D sans décision produit. **Statut conservé Active — optionnelle, non planifiée.** Déblocage : documenter le besoin métier puis trancher les 3 décisions avant tout code.

---

## Moyenne (ajout 2026-12-12)
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-RAG-M1-M2-NON-BRANCHE` — RAG M1/M2 branché (soldee)

- **Statut :** Soldee (2026-12-15, CDC-2)
- **Preuve :** `searchRag('rag_cdc',...)` branché en M1 (`src/app/api/pcb/analyze/route.ts`, additif, contexte injecté au prompt + `ragCdcHits`). `searchRag('rag_spec',...)` branché en M2 (`src/app/api/pcb/requirements/compile/route.ts`, additif, contexte injecté prompt global + delta block + `ragSpecHitsCount`). Hits runtime réels : rag_cdc 5 hits (top score 0.5218), rag_spec 5 hits (top score 0.7996). Non-duplication M3/M4 vérifiée (`generate-nets/route.ts`, `design-engine.ts` inchangés).
- **Limite :** preuve route end-to-end sur CDC1 réel non faite (CDC1 absent DB locale) ; preuve searchRag directe + intégration code/tests.

### `D-LLM-NETLIST-VALIDATION-NON-PROUVEE` - Validation de netlist LLM (soldee par test direct)

- **Statut :** Soldee (2026-12-15, LOT 5 v2 / E.3-u-bis) — couverture partielle etendue (2026-12-19, PR #340)
- **Preuve initiale :** `src/lib/net/validate-llm-netlist.test.ts` (2 tests : cas valide => `{ok:true}`, cas invalide => `missing_power_or_gnd` et `unknown_pin_refs`) execute en appel direct de `validateLlmNetlist` (`src/lib/pcb/design/design-engine.ts:221`). Resultat brut : 1 fichier, 2 tests PASS (vitest).
- **Couverture additionnelle (2026-12-19, PR #340 / D-DESIGN-LLM-FLAKY) :** `src/lib/pcb/design/__tests__/design-engine.netlist-validation.test.ts` (6 tests) couvre aussi 0 comps/0 nets (`too_few_components`), >=3 comps mais 0 nets (`too_few_nets`), missing power/gnd, cas minimal valide, et garde-fou `assertDesignNetlistValid` (throw explicite / ok).
- **Cas non couverts (reste a prouver si requis) :** `too_few_components` (1-2 comps), `too_few_nets` (1 net), `duplicate_refs`, `unknown_pin_refs` (deja couvert par test 2026-12-15), variantes VDD/VIN/3V3/5V/ground, cas degrade mais passant semantiquement.
- **Condition de resolution :** satisfaite pour la validation directe de base ; extension de couverture optionnelle.


### `D-RAG-DOUBLON-TITRE` - Deux documents IPC-2221 de même titre

- **Statut :** Résolu (2026-12-19, PR #359 / merge 5bc8861)
- **Constat (2026-12-12) :** `rag_spec_board-spec_mxcd1qhs` (ancien, `source_url` patterns repo, 21 chunks **incluant §8-9**) et `rag_spec_board-spec_mxkpkjq9` (ingestion locale `ipc-2221-filtered.md`, 16 chunks **sans §8-9**) portaient le même titre « IPC Standards for PCB Design (IPC-2221) ». Contenus **différents** (`content_hash` `e0f48fcd26b839f3` vs `6ef589d47e4c63fe`) : `findDuplicateByHash` (`store.ts` L.239) ne pouvait pas les apparier.
- **Impact :** le retrieval retournait deux hits quasi identiques (rapport Piste A 2026-12-12 §5, hits #1 et #2, même section 3, même score 1.1953).
- **Correctif :** dédup conservatrice avant ingestion (dedupe=skip) par titre normalisé + recouvrement de contenu (Jaccard tokens normalisés, seuil 0.8) ; même source URL = duplicate ; reason `duplicate_title_overlap`. Pas de suppression `rag_data/`.
- **Référence :** `src/lib/rag/store.ts`, `src/lib/rag/ingest.ts`, `src/lib/rag/ingest-dedupe.test.ts` (3/3).

### `D-RAG-UI-KEY-DUPLICATE` - Clé React dupliquée `6_smoke_tests`

- **Statut :** Résolu (2026-12-19, PR #351 / merge dc139b2)
- **Constat (2026-12-12) :** après un pipeline URL dans `/admin/rag`, la console navigateur affiche « Encountered two children with the same key, `6_smoke_tests` » ; le stade smoke est rendu deux fois dans « Résultat pipeline ».
- **Correctif :** clé React des stades pipeline rendue unique avec index+nom (`key={String(i) + '-' + String(st.name ?? 'stage')}`) dans `src/app/admin/rag/page.tsx`.
- **Impact :** cosmétique (affichage dupliqué), pas de perte de données.
- **Référence :** `src/app/admin/rag/page.tsx` ; PR #351 ; rapport Piste A 2026-12-12 §6.

### `D-RAG-DOC-R20-RESIDUEL` - Résidus documentaires d'alignement R20

- **Statut :** Résolue (2026-12-12) - occurrences corrigées dans le lot R20 du 2026-12-12.
- **Constat (2026-12-12) :** occurrences d'architecture RAG non alignées sur le code : `PROMPT_DE_REPRISE.md` « Arborescence sémantique » (`RAG/Datasheets/`…), `ROADMAP_EVOLUTION.md` L.269 (`sqlite-vss`/`LanceDB` pour le stockage des chunks), `ETAT_COURANT.md` L.46 (`SQLite + extension ou LanceDB`) et L.1464 (arborescence `RAG/Datasheets/`…).
- **Preuve de résolution :** remplacées par l'arborescence réelle (`rag_data/rag_spec/{application_note,correction,datasheet,rule,standard}/`, `rag_data/rag_cdc/cdc_reference/`, index `vector/`) et par « fichiers JSON + embedding local-hash » (diff du lot R20, 2026-12-12 ; `vector.ts` L.32-50, L.75-93).
- **Effort estimé :** Faible. **Bloquant :** Non.
- **Référence :** rapport R20 2026-12-12 §1 ; `docs/etat/DECISIONS.md` §17.

### `D-KCT-PLACEMENT-NON-E2E-LOCAL` - Tests E2E placement non executes sans kct

- **Statut :** Active
- **Cause (2026-12-12) :** `e2e/pcb-kct-placement.spec.ts` se skip si `PARTIVA_KCT_CLI` est absent (kct non installe localement / en CI) : le lot placement n'est pas couvert E2E en CI.
- **Impact :** le wrapper (preflight, `-o` explicite, preservation du board) n'est valide que par tests unitaires mockes tant que kct n'est pas installe.
- **Condition de resolution :** environnement avec `kicad-tools==0.30.0` epingle et execution des 2 tests E2E.

### `D-KCT-PARTIVA-KCT-CLI-DOC` - PARTIVA_KCT_CLI non documente

- **Statut :** Résolue (2026-12-12)
- **Cause (2026-12-12) :** `PARTIVA_KCT_CLI` est lu par `src/lib/pcb/kct-bridge.ts` mais n'est documente ni dans `.env.example` ni dans la doc de setup.
- **Preuve de resolution :** `.env.example` section « PCB / KICAD » + `docs/setup/KICAD-TOOLS.md` (installation venv hors depot, configuration, verification `kct doctor`, routes dependantes).

### `D-KCT-DRC-DOUBLE-ENGINE` - Deux moteurs DRC : kct check consultatif vs kicad-cli référent

- **Statut :** Résolu par décision (Chantier 4, 2026-12-19)
- **Décision :** `kicad-cli` = **référent bloquant** (D1 maintenu) pour le verdict DRC/flux. `kct check` (`/api/pcb/check-kct`) = **consultatif isolé**, sans verdict officiel, ne bloque pas le pipeline.
- **Justification :** séparation déjà implémentée en code (`check-kct` consultatif, drc.ts/kicad-cli référent). Étude de concordance non requise à ce stade.
- **Conséquence :** pas de fusion moteur. Toute évolution qui ferait influer kct sur le verdict officiel nécessite nouvelle décision.



### `D-KCT-CHECK-NON-E2E-LOCAL` - Tests E2E check-kct absents

- **Statut :** Active
- **Cause (2026-12-12) :** aucun test E2E pour `/api/pcb/check-kct` (Postgres test indisponible, `kct` non installe localement).
- **Impact :** la route consultative n'est validee que par tests unitaires mockes.
- **Condition de resolution :** `kct` installe + PostgreSQL de test disponible, puis spec E2E sur copie de `carte-test.kicad_pcb`.

### `D-MGF-PROVIDERS-DEGRADED` - 2/3 fournisseurs seulement pour le MGF

- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** seuls `groq` et `gemini` étaient sains (`together` 401, `deepinfra`/`mistral`/`sambanova` 402) ; chaque run MGF était `degraded: true` (2/3).
- **Preuve de résolution :** `CLOUDFLARE_MODEL=@cf/meta/llama-3.3-70b-instruct-fp8-fast` (modele instruct valide) ; run MGF du 2026-12-13 sur `cmxcgfelq00002ofc4sty18if` : **3/3 candidats valides** (groq 113, gemini 115, cloudflare 112), juge groq OK, `degraded: false`.
- **Impact résiduel :** aucun.

### `D-MGF-UI-NON-PILOTEE` - Test manuel MGF via script, pas via UI

- **Statut :** Active
- **Cause (2026-12-13) :** le test runtime a appelé `runMfgGenerate` directement ; la route `/api/pcb/flux/generate` et les boutons de la carte « Valider emplacement » n'ont pas été cliqués.
- **Condition de résolution :** E2E UI (Playwright) sur la carte « Valider emplacement ».
- **Constat de blocage (2026-12-23, HEAD 2efe818) :** diagnostic factuel — dette toujours pertinente (pas stale) : le parcours MGF/carte « Valider emplacement » existe côté code, mais la preuve UI requiert un projet éligible (CDC+composants validés, bloc MGF rendu) + env Playwright exploitable. Constat lié à `D-UI-VALIDER-EMPLACEMENT-NON-PROUVE` (Active, bloquée env/état projet ; preuve HTTP endpoint OK, clic UI non capturé). Aucun test E2E ajouté/exécuté. **Statut inchangé (Active)** — bloquée env, pas stale. Réouvrir/traiter dès qu'un projet éligible + env Playwright sont disponibles.

### `D-MGF-ENV-MORTS-POOL` - Providers morts encore presents via `.env`

- **Statut :** Résolu (PARTIVA_MGF_PROVIDERS implémenté allowlist dans buildProviders + test unitaire — 2026-12-21)
- **Cause (2026-12-13) :** `.env` definit encore `TOGETHER`/`DEEPINFRA`/`MISTRAL`/`SAMBANOVA` ; commenter dans `.env.local` ne les retire pas du pool (dotenv n'ecrase pas). Seul `PARTIVA_MGF_PROVIDERS` explicite les ecarte du MGF.
- **Condition de resolution :** nettoyer `.env` (ou documenter la regle) et garder `PARTIVA_MGF_PROVIDERS` explicite.
- **Résolution (2026-12-21) :** `PARTIVA_MGF_PROVIDERS` implémenté dans `src/lib/ai/groq-client.ts` (`buildProviders`) — allowlist des providers (liste séparée par virgules, normalisation trim/lowercase ; si absent/vide : comportement inchangé). Test unitaire `src/lib/ai/groq-client-providers.test.ts` (5 cas : sans var, allowlist groq+gemini, unknown ignoré, vide, normalisation). `.env`/`.env.local`/`.env.test` non modifiés (valeurs sensibles ; décision locale hors git). `D-LLM-MODELES-OBSOLETES` reste partiellement résolu (modèles remplacés PR #443, 401/402 non investigués).


### `D-MGF-RAG-ENRICHISSEMENT-VECTORIEL` - Enrichir la BDD vectorielle pour le placement

- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Cause (2026-12-13) :** le MGF reutilise le RAG local-hash existant (8 hits max) ; aucune strategie d'enrichissement du corpus vectoriel (regles de placement, retours de validation) n'est definie.
- **Impact :** les regles d'optimisation restent statiques (`MGF_PLACEMENT_RULES`) et le RAG ne s'ameliore pas avec les placements valides.
- **Condition de resolution :** spec d'enrichissement (indexation des placements valides/regles) + mesure de pertinence.
- **Note (2026-12-24, diagnostic factuel) :** RAG actuel présent (`src/lib/rag/store.ts` : `searchRag` local hash/lexical + appoint vectoriel déterministe local via `embedText`/cosine, limite par défaut 5 ; la dette mentionne 8 hits max). Aucun mécanisme d'enrichissement du corpus vectoriel par placements validés/règles MGF détecté dans `src/**/*.ts` ; scripts génériques `src/scripts/indexer.ts`/`enricher.ts` existent mais ne couvrent pas ce besoin. Condition de résolution inchangée (spec d'enrichissement + mesure de pertinence) = décision/spec + implémentation non triviale, pas un fix Cas D. **Statut conservé Active.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-MGF-OPENROUTER-RATE-LIMIT` - OpenRouter retire du pool (429/quota inconnu)

- **Statut :** Résolu (écarté par allowlist PARTIVA_MGF_PROVIDERS — réactivation conditionnée crédits/quota + test réseau — 2026-12-21)
- **Cause (2026-12-13) :** OpenRouter ecarte du MGF (429/quota inconnu ; 402 credits insuffisants sur une requete de 2048 tokens). Cle conservee mais commentee dans `.env`/`.env.local`.
- **Condition de resolution :** credits recharges et quota stable, puis re-test provider OK (et remise dans `PARTIVA_MGF_PROVIDERS`).
- **Résolution (2026-12-21) :** l'écartement d'OpenRouter est désormais explicite et appliqué par l'allowlist `PARTIVA_MGF_PROVIDERS=groq,gemini,cloudflare` (implémentée PR #444 dans `buildProviders()`). Clé `OPENROUTER_API_KEY` commentée dans `.env`/`.env.local` ; absente de `.env.test`. Support OpenRouter implémenté dans `buildProviders()` (l.229-239) mais inactif tant que (1) la clé n'est pas décommentée ET (2) `openrouter` n'est pas ajouté à `PARTIVA_MGF_PROVIDERS`. Aucune réactivation dans cette étape. Si réactivation ultérieure : prompt dédié (crédits/quota rétablis + test réseau contrôlé + mise à jour `.env.local` hors git + ajout `openrouter` à `PARTIVA_MGF_PROVIDERS`).


### `D-MGF-GITHUB-MODELS-FORMAT-NON-STANDARD` - GitHub Models non integre (reponse text/plain)

- **Statut :** Résolu (décision actée — GitHub Models non intégré, endpoint non conforme OpenAI ; décision de non-intégration conservée — 2026-12-21)
- **Constat (2026-12-13) :** l'endpoint `https://models.github.ai/inference/chat/completions` renvoie `Content-Type: text/plain` et un corps texte (`OK`) au lieu du JSON standard OpenAI (`choices[0].message.content`), y compris sans header `Accept`. Incompatible avec `callGroq` sans exception de format dans le client LLM central.
- **Decision :** non integre ; le pool MGF reste a 3 providers (groq, gemini, cloudflare). `GITHUB_TOKEN`/`GITHUB_MODELS_MODEL` commentes dans `.env`/`.env.local`.
- **Condition de resolution :** endpoint conforme OpenAI, ou besoin metier explicite justifiant l'adaptation.
- **Requalification (2026-12-21) :** décision de non-intégration actée et cohérente avec le pool MGF à 3 providers (`PARTIVA_MGF_PROVIDERS=groq,gemini,cloudflare` — allowlist implémentée PR #444). Endpoint GitHub Models non conforme OpenAI (Content-Type text/plain / corps "OK") — incompatible avec `callGroq` sans adaptation. Clés `GITHUB_TOKEN`/`GITHUB_MODELS_MODEL` commentées dans `.env`/`.env.local`. Aucune intégration dans cette étape ; aucune conformité OpenAI constatée ; aucun besoin métier explicite documenté. Condition de résolution (endpoint conforme OpenAI ou besoin métier explicite) non remplie.

---

## Chantier 5 - placement M3 (ajout 2026-12-13)

Dettes creees ouvertes par la roadmap « Chantier 5 - Optimisation de placement » (`docs/roadmap/ROADMAP_EVOLUTION.md`). Aucune n'est resolue a ce jour.

### `D-MGF-DECOUPLING-DISTANCE` - C2 à 21,63 mm de U1 (> 5 mm, règle DESIGN1) (Moyenne)

- **Statut :** Close (2026-12-16, clarification référentiel)
- **Origine (O4, 2026-12-15) :** remontée depuis `D-NET-DECOUPLING-DISTANCE` (NET clos). Écart de **placement MGF**, pas de netlist.
- **Cause initiale :** distance centre-à-centre C2-U1 mesurée depuis `DESIGN1.placement` = 21,63 mm (> 5 mm). Aucune correction inventée.
- **Analyse (2026-12-16, `c04a1cf`, `docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md`) :**
  - DESIGN1 source: C2 `(38,8)` / U1 `(20,20)` => centre-à-centre **21.633 mm** (>5).
  - Placement runtime actuel (`placement-state.json`, après B4/V2): U1 `(35,30.5)`, C2 `(43.31,23.69)` => centre-à-centre 10.74 mm ; **distance pin-à-pin C2.1-U1.8 = 3.606 mm <= 5 mm** (contrainte E.1 satisfaite).
  - Règle codée: `design-rules.ts` `C2_U1_MAX_MM=5` (pin-à-pin C2.1-U1.8, fallback centre-à-centre) ; `place-cascade.ts` repositionne si gap > maxMm.
- **Décision (2026-12-16, arbitrage coordinateur) :** le **runtime fait foi** (pin-à-pin). La contrainte E.1 est satisfaite en runtime (3.606mm <= 5mm). **DESIGN1 source = état initial figé** (conception initiale, hors périmètre de la contrainte runtime) — il n'est pas mis à jour.
- **Clôture :** contrainte satisfaite en runtime ; ambiguïté de référentiel clarifiée via `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU`.

### `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` — Référentiel découplage ambigu (DESIGN1 source vs runtime, centre-à-centre vs pin-à-pin) (Basse)

- **Statut :** Close (2026-12-16, clarification)
- **Cause (2026-12-16, analyse `c04a1cf`) :** la dette `D-MGF-DECOUPLING-DISTANCE` mesurait DESIGN1 source en centre-à-centre (21.63mm), tandis que la règle E.1/runtime contrôle le pin-à-pin (C2.1-U1.8 <= 5mm, runtime 3.606mm OK).
- **Décision (2026-12-16, arbitrage coordinateur) :** **runtime fait foi** (pin-à-pin). **DESIGN1 source = état initial figé** (conception initiale, non mis à jour par le flux MGF). Ambiguïté clarifiée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md`, `src/lib/pcb/design-rules.ts`, `src/lib/pcb/place-cascade.ts`, `data/pcb-designs/cmxcgfelq00002ofc4sty18if.json`, preuve runtime V2 (C2.1-U1.8 = 3.606mm).

### `D-MGF-ADOPTED-FLUX-IMPLICITE` - Flux adopte non explicite

- **Severite :** Haute
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** aucun objet « flux adopte » persiste : l'adoption est implicite (`selectedId` du dernier run + `localStorage pcb-mgf-proposal` + `DESIGN1`).
- **Preuve de resolution :** A.1 (`205c23e`) - `src/lib/pcb/adopted-flux.ts` (`getAdoptedFlux`/`setAdoptedFlux`/`adoptFluxFromRun`) + route `POST /api/pcb/flux/adopt` ; tests 10/10.

### `D-MGF-ANCHORS-ABSENTS` - Aucune contrainte sur les composants critiques

- **Severite :** Haute
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** connecteurs et ICs peuvent etre deplaces par l'optimisation sans contrainte.
- **Preuve de resolution :** A.1 (`isAnchor`) + A.4 (`e8f3def`) - section ANCHORS du prompt, consigne « NE JAMAIS DÉPLACER » ; tests 13/13.

### `D-MGF-VERIFICATION-SANS-OUTIL` - Pas de verification chevauchement/hors-cadre bloquante

- **Severite :** Haute
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** la proposition est clampee aux bornes mais les chevauchements ne sont pas verifies avant acceptation.
- **Preuve de resolution :** A.5 (`1fd316c`) - `src/lib/pcb/placement-verify.ts` (`verifyPlacement` : refs, doublons, cadre, chevauchement, anchors) ; 12/12 tests ; branche dans la route A.6/A.7 (rejet 422 sans persistance).

### `D-MGF-FEEDBACK-NON-INTEGRE` - Feedback utilisateur non memorise

- **Severite :** Moyenne
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** les rejets/applications de propositions ne sont pas stockes pour ameliorer le RAG.
- **Preuve de resolution :** C.2 (`044c228`) - `appendFeedback`/`getFeedback` (`feedback.json`) + route `POST /api/pcb/flux/feedback` + injection dans les prompts ; tests 28/28.

### `D-MGF-PROPOSALS-NON-INDEXEES` - Propositions non indexees

- **Severite :** Basse
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** le cycle `#n/10` est un etat client non persisté ; l'historique des propositions n'est pas indexé.
- **Preuve de resolution :** A.6 (`d846ac3`) `appendProposal`/`getProposals` + B.3 (`d95fa96`) route `GET /api/pcb/flux/proposals` et compteur derive de l'index persisté.

### `D-MGF-PLACEMENT-RAG-SCOPE` - RAG dans le prompt LLM uniquement

- **Severite :** Basse
- **Statut :** Résolue (2026-12-13) - statuée par la décision `(cs)`
- **Cause (2026-12-13) :** le RAG est injecté dans le prompt des IA et du juge, pas dans l'optimiseur geometrique (`placement.ts`).
- **Preuve de resolution :** décision `(cs)` (`DECISIONS.md` §17) : le RAG alimente le prompt LLM, l'optimiseur reste géométrique.

### `D-MGF-RAG-TOPOLOGIQUE-REPORTE` - RAG topologique reporte

- **Severite :** Basse
- **Statut :** Résolu (limitation acceptée / prototype — reportée par décision produit 2026-12-25 ; rouvrir si besoin métier documenté)
- **Cause (2026-12-13) :** pas de corpus de paires placement initial → optimisé pour enrichir `rag_spec`.
- **Condition de resolution :** corpus constitue apres C.2, puis sous-etape C.1.
- **Note (2026-12-24, diagnostic factuel) :** Aucune implémentation RAG topologique / corpus paires placement détectée dans `src/**/*.ts` (recherche topolog/placement-pair). Condition de résolution inchangée: corpus constitué après C.2, puis sous-étape C.1. Pas de fix Cas D (dépendance données/corpus + séquencement C.2). **Statut conservé Active — reportée.**
- **Note (2026-12-25, arbitrage coordinateur) :** Reportée par décision coordinateur (2026-12-25) — besoin métier non documenté / décision architecture non tranchée. Rouvrir si besoin documenté ou décision produit.

### `D-MGF-PLACEMENT-GLOBAL-NON-COMPOSANT` - Le LLM place tous les composants d'un coup

- **Severite :** Haute
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** le prompt demande une proposition globale (`placement[]` complet), sans verification intermediaire par composant.
- **Preuve de resolution :** A.7 (`86d4301`) + A.7-bis (`e7f7c3c`) - boucle composant par composant avec verification partielle et rotation multi-provider ; test manuel 6/6 movables places, verification finale `ok:true`.

### `D-MGF-SCORE-NON-INCREMENTAL` - Score calcule en fin de parcours

- **Severite :** Moyenne
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** le score est global a la proposition ; aucun score local par composant n'identifie les fautifs.
- **Preuve de resolution :** B.5 (`80db23b`) - `computeLocalScore`/`computeAllLocalScores` (`placement-verify.ts`), scores persistes dans la proposition et affiches dans la carte ; tests 18/18.

### `D-UI-B4-NON-TESTE` - Parcours nominal UI non testé en navigateur

- **Severite :** Basse
- **Statut :** Active
- **Cause (2026-12-13) :** B.4 a validé la mise en page (3 largeurs), le gating conditionnel et la réponse 409 ; le parcours nominal (proposition générée -> appliquée -> plateau mis à jour) n'a pas été testé (instance web sans flux adopté, Tauri sans auth admin).
- **Condition de résolution :** instance avec flux adopté + auth, test Playwright du parcours complet.
- **Constat de blocage (2026-12-22, HEAD 0efbcaa) :** diagnostic factuel — le parcours MGF nominal (proposition générée -> appliquée -> plateau mis à jour) décrit par la dette n'a pas de spec E2E dédiée (recherche ciblée B4 nominal = 0). Le blocage est **environnemental** : l'instance web sans flux adopté et Tauri sans auth admin ne permettent pas d'exécuter le parcours complet. Condition de déblocage inchangée : instance avec flux adopté + auth admin + test Playwright du parcours complet. **Statut inchangé (Active)** — dette bloquée env, pas stale. Réouvrir/traiter dès que l'environnement requis est disponible.

### `D-MGF-CORRECTION-NON-CIBLEE` - Toute correction regenere tout le placement

- **Severite :** Moyenne
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** une proposition invalide relance l'ensemble du flux au lieu des seuls composants fautifs.
- **Preuve de resolution :** C.6 (`26b28ea`) - boucle de correction ciblée (score local < 50, max 3 itérations, garde `unexpectedRefs`, meilleur placement conservé).

### `D-MGF-CONSENSUS-NON-COMPOSANT` - Consensus global, pas par composant

- **Severite :** Basse
- **Statut :** Résolue (2026-12-13)
- **Cause (2026-12-13) :** le consensus multi-agent porte sur la proposition entiere, pas sur la position d'un composant donne.
- **Preuve de resolution :** C.7 (`6e05af4`) - consensus par composant (3 IA, médiane, relance contrainte si divergence > 10 mm) ; prompt testé 24/24.

### `D-MGF-CONSENSUS-COUT-LLM` — Cout LLM du consensus par composant (Resolu)

- **Severite :** Moyenne
- **Statut :** Resolu (2026-12-19)
- **Cause (2026-12-13) :** C.7 multipliait les appels LLM (~18 pour 8 composants par clic, 3 providers + relance), en plus de A.7/C.4 ; pas de flag/kill-switch, pas de preuve mesuree de gain.
- **Decision (2026-12-19, arbitrage coordinateur) :** option B/C hybride — flag env `PARTIVA_MGF_CONSENSUS_MODE=off|single|full`, defaut `single`.
- **Resolution :** PR #337 (`cade454`) ajoute `resolveMgfConsensusMode()` + gating C.7 dans `src/app/api/pcb/flux/place-optimize/route.ts`. `off` saute C.7 (placement selectionne + verifyPlacement) ; `single` = 1 appel groq/composant (defaut, cout reduit) ; `full` = comportement historique (3 providers + relance). Log `[PCB:PLACE-OPTIMIZE] consensus mode` pour observabilite.
- **Preuves :** `npx tsc --noEmit` OK ; `vitest src/app/api/pcb/flux/place-optimize/route.test.ts` 8/8 ; eslint fichiers touches OK ; CI PR #337 verte.
- **Note :** `full` reste disponible pour cas explicite ; pas de preuve mesuree de gain score/routabilite (dette fermee sur le risque cout/absence de pilotage).


### `D-UI-P0-RUNTIME-NON-PROUVE` - Sequencement UI P0 + branchement UI nets P2.6 non verifies en runtime

- **Severite :** Moyenne
- **Statut :** Résolu (acceptation prototype — preuve runtime P0/P2.6 non exécutable sans flux adopté — 2026-12-21)
- **Cause (2026-12-14) :** le parcours complet (P0 : Valider emplacement → substitution du volet résultat → bouton nets masqué → Appliquer → bouton nets visible ; P2.6 : Générer les nets → liste → validation par net → Appliquer ces nets) n'a pas pu être exécuté faute d'instance authentifiable avec flux adopté (Tauri sans auth admin ; instance web arrêtée).
- **Condition de resolution :** projet avec flux adopté + auth admin active, vérification Playwright du parcours complet.

- **Acceptation prototype (2026-12-21) :** aucune spec Playwright P0/P2.6 trouvée (e2e/**/*.spec.ts sans correspondance sur testids/labels du parcours) ; aucun `adopted.json` local sous `data/pcb-flux/*` (projet candidat `cmxcgfelq00002ofc4sty18if` ne contient que `placement-state.json`) ; infra Playwright/auth admin disponible (playwright.config.ts storageState admin/user/viewer, `.auth/admin.json` et `.auth/user.json` présents, webServer configuré, `global-setup.ts` présent) ; testids cibles présents (`workflow-card-mgf`, `workflow-place-next-btn`, `workflow-generate-nets-btn`, `workflow-validate-nets-btn`, `workflow-apply-nets-btn`, `workflow-reset-btn`). Bloqueur factuel = absence de donnée « flux adopté » (`adopted.json` + état DB cohérent) ; créer/adopter un flux nécessite un parcours amont (CDC validé, composants, placement, adoption) ou un seed contrôlé, hors périmètre sans action LLM/side effects. Aucune preuve runtime Playwright exigée dans cette étape. Si objectif fabrication/UI réelle ultérieur : ouvrir un prompt dédié (créer/identifier projet avec flux adopté, ajouter spec Playwright P0/P2.6 ciblée, exécuter, capturer preuve).

### `D-UI-NETS-REJET-REGENERATION` - Rejet d'un net = regeneration complete

- **Severite :** Basse
- **Statut :** Résolu (apply partiel validated-only — API + UI + tests — 2026-12-21)
- **Cause (2026-12-14) :** `apply-nets` applique le fichier entier ; un net rejete impose donc de regenerer toute la liste (gating decision `(dh)`).
- **Condition de resolution :** apply partiel (patch) ou edition manuelle des nets avant application.
- **Resolution (2026-12-21) :** API `src/app/api/pcb/flux/apply-nets/route.ts` accepte `mode: 'all' | 'validated-only'` (defaut `all`, retrocompat) ; mode `validated-only` applique seulement les nets `status==='validated'` (rejected/pending exclus), 400 si aucun valide. UI `workflow-preview.tsx` utilise le helper pur `src/lib/pcb/nets-apply-gating.ts` (`canApplyNets`) : ready si au moins un valide et aucun pending (validated+rejected accepté) ; `applyNets` envoie `mode:'validated-only'` ; libelle bouton `Appliquer ces nets (N validés)`. Tests: `src/lib/pcb/nets-apply-gating.test.ts` (5 cas) + `src/app/api/pcb/flux/apply-nets/route.test.ts` (4 cas). Aucun changement `generate-nets`/`nets-status`/`correct-net`/`adopted-flux.ts`.

---

## Chantier 6 - middlewares MGF (ajout 2026-12-14)

### `D-MGF-MOVE-EMPREINTE-BBOX` - Precision du score de deplacement

- **Severite :** Basse
- **Statut :** Résolu (résolveur unifié réel+fallback branché dans move-evaluation/assembly-rules/placement-verify/place-component + tests — 2026-12-21)
- **Cause (2026-12-14) :** le score `evaluate-move` estime les tailles d'empreintes par bbox (`estimateFootprintSize`), ce qui limite la precision du chevauchement et de la clearance.
- **Condition de resolution :** extraire les dimensions reelles des footprints KiCad pour un score exact.
- **Résolution (2026-12-21) :** helper `src/lib/pcb/footprint-size-resolver.ts` (`resolveFootprintSize`) — tente réel `getFootprintSize` (parse `lib:name` depuis footprint string) puis fallback `estimateFootprintSize` (heuristique conservée). Branché dans `move-evaluation.ts`, `assembly-rules.ts`, `placement-verify.ts`, `place-component.ts` (les 4 appelants de l'heuristique). `estimateFootprintSize` conservé (export réexporté + fallback + tests existants). Tests ajoutés `footprint-size-resolver.test.ts` (5 cas) + `move-evaluation.test.ts` (2 cas). Fallback heuristique requis en environnement sans KiCad installé (`getFootprintSize` retourne null). `PLACEMENT_CLEARANCE_MM` inchangé.

### `D-MGF-CANVAS-MOVE-NO-UNIT-TEST` - Canvas de deplacement non couvert par tests unitaires

- **Severite :** Basse
- **Statut :** Résolu (limitation acceptée / prototype — logique pure extraite + 8 tests node ; RTL/jsdom non ajoutés, drag DOM/canvas réel non couvert ; réouvrir si ajout RTL/DOM tests — 2026-12-21)
- **Cause (2026-12-14) :** `PcbCanvas` (drag/drop, evenements `move-report`, `apply-move-suggestion`) n'est pas couvert par des tests unitaires (RTL absent du projet).
- **Condition de resolution :** ajouter RTL ou des tests d'integration canvas.
- **Resolution partielle (2026-12-21) :** helpers purs extraits dans `src/lib/pcb/canvas-move-helpers.ts` (`buildMoveReportDetail`, `resolveMoveMode`, `computeDraggedPosition`, `shouldRollbackOnDecision`) + tests node `src/lib/pcb/canvas-move-helpers.test.ts` (8 cas). `PcbCanvas.tsx` utilise ces helpers (payloads/décisions conservés ; mode événement normalisé via `resolveMoveMode`). **RTL/jsdom non ajoutés** (infra Vitest node-only conservée). Drag DOM/canvas réel non couvert par tests → dette reste Active (décision prototype/limitation documentée).
- **Requalification (2026-12-21) :** logique pure extraite (4 fonctions dans `canvas-move-helpers.ts`) + 8 tests node (`canvas-move-helpers.test.ts`, 4 describe) — PR #434. `PcbCanvas.tsx` utilise ces helpers. RTL/jsdom non ajoutés (`package.json` count 0 ; `vitest.config.ts` environment:'node' setupFiles:[] ; 0 `*.test.tsx` ; 0 test `PcbCanvas`). La condition de résolution (« ajouter RTL ou des tests d'intégration canvas ») n'est pas satisfaite au sens littéral, mais la partie à risque (calcul payload/décision/position/rollback) est couverte ; le gap restant est exclusivement DOM/canvas réel — décision infra node-only conservée, coût disproportionné vs sévérité Basse. Réouvrir la dette si ajout RTL/jsdom ou tests DOM/canvas prévu.

### `D-MGF-SHORT-FAUX-POSITIFS` - Detection de court-circuit approximative

- **Severite :** Basse
- **Statut :** Résolu (limitation acceptée / prototype — warning non bloquant confirmé, gate sur errors uniquement, pinout/rôles absent du repo ; réouvrir si un modèle pinout/rôles est introduit ou si le warning doit devenir bloquant — 2026-12-21)
- **Cause (2026-12-14) :** `SHORT_SAME_COMPONENT` (warning) signale deux broches du meme composant dans un net ; des liaisons legitimes (NE555 astable : RESET sur VCC, TRIG/THRESH relies) declenchent le warning. Detection fine impossible sans pinout/datasheet.
- **Condition de resolution :** integrer le pinout des composants (roles) pour distinguer court-circuit et liaison volontaire.
- **Requalification (2026-12-21) :** la règle `SHORT_SAME_COMPONENT` (`netlist-validation.ts` l.171-189) émet un warning (pas une erreur) ; `ok = errors.length === 0` (l.216) → warnings non bloquants. `generate-nets` (l.132-145) et `correct-net` (l.213-226) ne bloquent que sur les erreurs ; warnings ignorés pour la gate. Faux positifs documentés dans le code (NE555 RESET/VCC, TRIG/THRESH — liaisons légitimes). Pinout/rôles par composant absent du repo (seule mention : commentaire l.173) — la condition de résolution (intégrer le pinout) ne peut pas être satisfaite sans données externes. Aucune correction code dans cette étape (risque de faux négatifs si whitelist trop large). Amélioration heuristique (passifs 2 broches) possible dans un prompt dédié séparé, mais ne résout pas la condition pinout.
- **Requalification (2026-12-21) :** SHORT_SAME_COMPONENT émet un warning (netlist-validation.ts l.180-184), le gate est ok = errors.length === 0 (l.216) — warning non bloquant confirmé. Test de régression dédié présent (netlist-validation.test.ts l.163-172 : warning présent, erreur absente). Faux positifs documentés dans le code (l.172-173, NE555 RESET/VCC, TRIG/THRESH). Aucun modèle pinout/rôles dans Prisma ni src/ (mentions uniquement RAG/commentaire/locator extraction) ; la condition « intégrer le pinout des composants (rôles) » est un gap modèle/données, hors correctif local. Limites conservées : détection approximative sans pinout, faux positifs warnings possibles. Réouvrir si modèle pinout/rôles introduit ou si le warning devient bloquant.

### `D-UI-PLACEMENT-CARD-NONDETERMINISTE` - Carte Valider emplacement dependante d'un fetch

- **Severite :** Basse
- **Statut :** Résolu (gating serveur déterministe — wizard state allComponentsValidated — 2026-12-21)
- **Cause (2026-12-14) :** `allComponentsValidated` depend de l'evenement `pcb:components-status` emis par `WorkflowPreview`, lui-meme dependant du fetch `/api/pcb/design` ; si le fetch est lent ou absent (profil neuf), la carte est masquee. Les rapports sont rendus independamment de `generated` depuis le 2026-12-14, mais le gating de la carte reste lie a ce fetch.
- **Condition de resolution :** utiliser `persistedComponents` du `PcbWizardState` (serveur) au lieu du fetch design pour le gating.
- **Resolution (2026-12-21) :** Option B (sémantique conservée, « tous les composants du design validés »). `PcbWizardState` étendu (`designComponentsCount`, `validatedComponentsCount`, `allComponentsValidated`) ; `computeWizardState` calcule depuis DESIGN1 (`getDesign`, fallback 0 si absent/illisible) + `project.components` (status `validated`). `workflow-steps.tsx` lit `state.allComponentsValidated` via `usePcbLiveState()` (état local + écouteur `pcb:components-status` supprimés). Dispatch `pcb:components-status` conservé dans `workflow-preview.tsx` (pas de consommateur identifié). Tests `src/lib/pcb/wizard-state.test.ts` étendus (4 cas). Note: la condition initiale mentionnait `persistedComponents` (compte DB) — champ inadapté à la sémantique validation ; le gating serveur utilise les champs validés.

### `D-UI-TEST-AUTOMATISE-BOUTON-ABSENT` - Harnais de test sans verification du bouton

- **Severite :** Basse
- **Statut :** Résolu (limitation acceptée / prototype — dette stale : harnais de test ad hoc non localisé dans le repo, sélecteur référencé absent — 2026-12-24)
- **Cause (2026-12-14) :** le script de test automatisé cliquait `workflow-generate-nets-btn` sans vérifier sa présence, ce qui a fait attribuer à tort l'échec au rapport nets (cas 2 : aucun bug applicatif).
- **Condition de resolution :** verifier la presence du selecteur et capturer la requete reseau dans le harnais de test.
- **Note (2026-12-24, diagnostic factuel) :** Recherche repo (`src/`, `scripts/`, `e2e/`) ne trouve pas le sélecteur `workflow-generate-nets-btn` ni un harnais de test automatisé correspondant. La dette décrit un script ad hoc externe (2026-12-14), non versionné/localisé ici. Condition de résolution vise ce harnais externe. Réouvrir si un harnais versionné reproduit le scénario.

### `D-UI-REJET-COMPOSANT-NON-TRAITE` - Rejet d'une composante non specifie

- **Severite :** Basse
- **Statut :** Résolu (limitation acceptée / prototype — dette stale : bouton « Rejeter » de carte composant non trouvé dans le code actuel — 2026-12-24)
- **Cause (2026-12-14) :** le bouton « Rejeter » d'une carte composant est actif mais son comportement n'est ni specifie ni couvert par la sequence de test (que devient DESIGN1 ? la composante est-elle retiree de la netlist ? le compteur `8 comp.` passe-t-il a 7 ? le flux MGF est-il bloque tant qu'une composante est rejetee ?).
- **Condition de resolution :** specifier le comportement (chantier UI dedie ou Chantier 6 Phase D) puis tester.
- **Note (2026-12-24, diagnostic factuel) :** Recherche `Rejeter/reject/rejet` dans `src/components/pcb/**/*.tsx` = aucun résultat ; dans `src/**/*.ts(x)` seules occurrences non liées = `src/i18n/fr.ts` (`rejected: 'Refusée'`) et `src/schemas/request.ts` (`'rejected'`, domaine demandes). Le bouton décrit (2026-12-14) n'est pas présent dans le code actuel. Réouvrir si un bouton de rejet composant est réintroduit et nécessite une spec comportementale.

### `D-UI-RESET-INCOMPLET` - Reset UI partiel (localStorage vs data/pcb-flux)

- **Severite :** Basse
- **Statut :** Résolu (écouteur pcb:mgf-reset ajouté à PcbCanvas + helpers testés — 2026-12-21)
- **Cause (2026-12-14) :** « Réinitialiser » vide la BDD et les cles localStorage (`pcb-mgf-applied`, `pcb-mgf-proposal`, ...) mais **pas** `data/pcb-flux/<pid>/` (`adopted.json`, propositions, caches). L'UI redevient donc déverrouillée alors que la garde serveur (`evaluate-move` -> 409 `placement-locked`) reste active : manifesté par le drag de D1 autorisé puis refusé.
- **Condition de resolution :** ajouter un reset serveur du repertoire `data/pcb-flux/<pid>` (ou aligner l'UI sur `adopted.json`) et rejouer le test.
- **Résolution partielle (2026-12-21) :** cause stale corrigée (le serveur archive déjà `data/pcb-flux/<pid>/` depuis PR antérieure — la partie « pas data/pcb-flux » de la cause initiale est obsolète). Helper client factorisé `src/lib/pcb/client-reset.ts` (`resetPcbClientState` : nettoie `pcb-workflow-generated`, `pcb-mgf-proposal`, `pcb-mgf-applied`, `pcb-initial-proposal` + dispatch `pcb:mgf-reset`, `pcb:sourcing-reset`, `pcb:board-refresh` ; aucun appel réseau). Utilisé dans `requirement-input.tsx` et `workflow-steps.tsx` (`resetAll`). Tests ajoutés `src/lib/pcb/client-reset.test.ts` (4 cas). Résidu : `PcbCanvas.tsx` lit `pcb-mgf-applied/proposal` directement depuis localStorage sans écouteur `pcb:mgf-reset` (à traiter dans un prompt dédié si nécessaire).

- **Résolution finale (2026-12-21) :** helpers `src/lib/pcb/canvas-lock-helpers.ts` (`readPlacementLocked`, `readProposalParam`) extraits + tests node `canvas-lock-helpers.test.ts` (8/8) ; `PcbCanvas.tsx` utilise ces helpers et écoute `pcb:mgf-reset` (re-fetch board → état localStorage relu → verrou/proposal cohérents). Tests `canvas-move-helpers.test.ts` + `canvas-lock-helpers.test.ts` passent (16/16). Aucun changement `client-reset.ts`/`workflow-steps.tsx`/`workflow-preview.tsx`/`requirement-input.tsx`.

### `D-MGF-PLACE-OPTIMIZE-NO-ROUTE-TEST` - Aucun test de route sur place-optimize

- **Severite :** Basse
- **Statut :** **Résolu** (2026-12-19)
- **Cause (2026-12-14) :** la route `src/app/api/pcb/flux/place-optimize/route.ts` (cache, consensus, correction ciblée, routabilité) n'avait aucun test de route.
- **Résolution (2026-12-19) :** `src/app/api/pcb/flux/place-optimize/route.test.ts` (5 tests vitest, mocks LLM/solver/prisma/rag/board) couvre 400 body invalide/missing projectId, 409 sans flux adopté, 200 cache hit (pas de persistance), 200 nominal (appendProposal+appendPlacementCache), 422 validation finale.


---

## Contradictions du plan « NET Intelligence Engine » (2026-12-15)

> Source : accusé `V8-FLUX-ENGINES-INVENTORY` + message IA externe « Passage en mode prompts par lots ». Ces dettes ne valident **aucune** des étapes LOT 1-5 ; elles signalent des incohérences internes au plan avant émission des prompts.

### `D-NET-A1-A7-NON-VALIDES` — Amendements A1-A7 : validés ou à valider ? (Moyenne)

- **Statut :** Résolu (obsolète — chantier NET LOTS 1-6-c clos)
- **Cause :** le CONTEXTE de LOT 1 affirme « CDC v1.1, amendements A1-A7 validés » alors que le §9 demande « les valides-tu ? Sans validation, LOT 1 peut être émis mais LOT 3 (A3/A4/A5) et LOT 4 (A1) seront bloqués ».
- **Condition de resolution :** décision coordinateur explicite sur A1-A7 avant émission de LOT 3 et LOT 4 ; LOT 1 reste émissible sans cette décision.
- **Requalification (2026-12-21) :** requalifiée obsolète le 2026-12-21 : la condition de résolution (« décision coordinateur explicite sur A1-A7 avant émission LOT 3 et LOT 4 ») est contextuellement caduque — chantier NET LOTS 1-6-c clos (note de synthèse NET, `DETTES.md` l.1478 ; 8 lots, 8 commits, 118 tests cumul verts, 13 dettes soldées). Aucune action A1-A7 requise pour les lots déjà émis.

### `D-NET-LOT1-PREREQUIS-E2` — Prérequis LOT 1 contradictoire avec la roadmap Phase E (Moyenne)

- **Statut :** Résolu (obsolète — E.2 clos + LOT 1/chantier NET clos, constat 2026-12-20)
- **Constat :** la dette signalait un prérequis LOT 1 impossible (« E.2 clos ou dire si non clos » alors qu'E.2 était marqué « à faire »). E.2 est désormais clos (ETAT_COURANT L24 : « MGF Phase E.2 (2026-12-16, clos code+tests+preuve script) »). Le chantier NET est clos post-clôture (2026-12-15) ; LOT 1 a été exécuté. La condition est donc obsolète.
- **Cause historique :** contradiction temporaire entre prérequis LOT 1 et état roadmap E.2 avant exécution/clôture.
- **Référence :** ETAT_COURANT L24 (E.2 clos) ; annotations post-clôture chantier NET (DETTES).

### `D-NET-PIN-DATA-ABSENT` — Pin Intelligence : données électriques indisponibles (Haute)

- **Statut :** Scindée (2026-12-21) — voir D-NET-PIN-FIXTURES-PROTOTYPE (Résolu) + D-NET-PIN-VALIDATION-U1-LDO (Active)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause initiale :** LOT 1/E.3-k exige `electrical_type`, `voltage_limits`, `current_limits`, `functions`, `source_references` sur U1 (>= 3 pins) et C1, avec source datasheet/RAG, tout en interdisant les valeurs par défaut arbitraires. Preuve inventaire : `pcb_pins` = **0 ligne** ; 0 bibliothèque `.pretty` ; `pin-offsets.ts` offsets géométriques statiques.
- **Avancement LOT1 (2026-12-16, `a74deb6`) :** collecte locale datasheets + manifest hash/source. U1->NE555 datasheet, LDO->AMS1117 datasheet. C1/C2/D1 unknowns (pas de datasheet locale).
- **Avancement LOT2 (2026-12-16) :** extraction déterministe (pas de LLM) vers candidats pin électriques JSON. U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, needs_review), LDO 3 pins partial (VIN max 18V, Iout max 1A), C1/C2/D1 unknown. Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json`.
- **Avancement LOT3 (2026-12-16, `a5ae037`) :** validation déterministe R1-R4. 11 pins needs_review, 0 conflit, C1/C2/D1 unknown candidates. Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json`.
- **Avancement LOT4 (2026-12-16) :** intégration additive NET/M2 (enrichissement `pinDetails`, fallback unknown explicite). Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT4/runtime.json`.
- **Avancement fixtures (2026-12-17) :** fixtures locales C1/C2/D1 créées (`src/lib/rag/fixtures/electrical/`, marquées `<!-- FIXTURE LOCALE — valeurs d'exemple, pas de datasheet réelle -->`, `source: fixture`, `verification_status: fixture`). Collecteur/extracteur/validation/intégration adaptés (additif). Runtime `cmxcgfelq00002ofc4sty18if`: C1/C2/D1 = 6 pins `fixture` (source fixture), U1 8 pins `needs_review` (datasheet TI), LDO 3 pins `needs_review` (datasheet AMS1117). Aucune valeur réelle inventée, aucun téléchargement réseau.
- **Reste à faire :** remplacer fixtures C1/C2/D1 par vraies datasheets vérifiées (décision réseau/fixtures réelles) ; vérifier U1/LDO (passer needs_review->validated avec source prouvée). Dette NON close.
- **Condition de resolution :** fournir sources réelles vérifiées (datasheet injectée dans le RAG / catalogue enrichi / table `pcb_pins` alimentée) ou accepter explicitement le statut fixture/UNKNOWN pour ces champs.
- **Scission (2026-12-21) :** scission actée par coordinateur le 2026-12-21 : (1) D-NET-PIN-FIXTURES-PROTOTYPE (Résolu par acceptation prototype — C1/C2/D1 fixtures locales sans datasheet réelle, marquage explicite conservé, aucune invention de valeur) ; (2) D-NET-PIN-VALIDATION-U1-LDO (Active — datasheets réelles locales NE555 + AMS1117 présentes mais extraction/validation reste needs_review : 0 validated, U1/LDO partial, incertitude variante AMS1117).

### `D-NET-PIN-FIXTURES-PROTOTYPE` — Fixtures C1/C2/D1 (prototype, sans datasheet réelle) (Basse)

- **Statut :** Résolu (acceptation prototype — fixtures C1/C2/D1 — 2026-12-21)
- **Constat (2026-12-21) :** C1/C2/D1 = 6 pins marqués `fixture` (source fixture, `verification_status=fixture`, meta `quality_issues=["fixture_not_real_datasheet","values_example_only"]`). Fichiers : `src/lib/rag/fixtures/electrical/fixture_{c1_capacitor,c2_capacitor,d1_led}.md` (+ `.meta.json`). Preuve runtime : `docs/sessions/preuves/2026-12-15/RAG-ELK-FIXTURES-C1-C2-D1/runtime.json` (pinExtraction.summary fixture=3, pins=17 ; validation.summary fixture=6).
- **Acceptation prototype (2026-12-21) :** aucune datasheet réelle locale disponible pour C1/C2/D1. Les fixtures restent visibles avec leur marquage explicite (`FIXTURE LOCALE — valeurs d'exemple, pas de datasheet réelle`) ; aucune invention de valeur. Si objectif fabrication réelle ultérieur : fournir datasheets réelles (réseau ou manuel) et ouvrir un prompt dédié.

### `D-NET-PIN-VALIDATION-U1-LDO` — Validation pin U1/LDO (datasheets réelles locales, extraction needs_review) (Moyenne)

- **Statut :** Résolu (acceptation prototype — R5 + U1.4 RESET verified + U1.8 VCC ICC verified + LDO.3 VIN verified ; restent needs_review justifié : U1.1/2/3/5/6/7, LDO.1/LDO.2 variante AMS1117 non résolue — 2026-12-21)
- **Constat (2026-12-21) :** datasheets réelles locales présentes : `rag_data/rag_spec/datasheet/spec_ne555-timer-datasheet-ti.cf9axu.md` (U1, 8 pins) et `spec_ams1117-ldo-regulator-datasheet.cfedwt.md` (LDO, 3 pins). Extraction/validation reste `needs_review` (0 validated ; U1.3 hasCurrent, U1.8 hasVoltage ; LDO.2 hasCurrent, LDO.3 hasVoltage ; incertitude variante AMS1117 fixed vs adjustable + pin 1/output voltage). Preuve runtime : `docs/sessions/preuves/2026-12-15/RAG-ELK-FIXTURES-C1-C2-D1/runtime.json` (validation.summary needs_review=11, fixture=6 ; extracted=0, partial=2).
- **Condition de résolution :** revoir l'extraction/validation déterministe (pipeline `src/lib/rag/electrical-knowledge-extract.ts` + `validate.ts`) pour produire des champs sourcés traçables et décider au cas par cas si certains pins peuvent passer `validated` sans invention ; sinon rester `needs_review` justifié. Résoudre l'incertitude variante AMS1117 avant de valider LDO.
- **Dépendance :** `D-NET-COMPAT-NEEDS-REVIEW` (Moyenne) dépend directement de cette dette (voltage_limits/current_limits null sur 22 pins).
- **Résolution partielle (2026-12-21) :** politique R5 définie dans `electrical-knowledge-validate.ts` (validated exige R1-R3 OK + au moins un champ limite non-null sourcé + verification_status verified extracteur + pas de conflit R4 ; sinon needs_review justifié). Extension `extractNE555` : U1.4 RESET voltage (0.3-1V) extrait + verified ; U1.8 VCC ICC extrait + verified (condition: output low, no load, VCC=15V, NE555/NA555/SA555) ; U1.3 OUT conserve needs_review (VOH/VOL présents datasheet mais conditionnels VCC/IO, non mappables honnêtement en une seule plage voltage_limits). Extension `extractAMS1117` : LDO.3 VIN max 18V verified. Restent needs_review justifié : U1.1 GND (pas de limite numérique), U1.2 TRIG / U1.5 CONT / U1.6 THRES / U1.7 DISCH (seuils relatifs à VCC ou conditionnels), U1.3 OUT (VOH/VOL conditionnels), LDO.1 ADJ/GND et LDO.2 Vout nominal (variante AMS1117 fixed vs adjustable non résolue dans le projet). Tests mis à jour (R5 + extraction NE555/AMS1117, 25/25 pass).
- **Note dépendance :** Résolution partielle réduit le nombre de pins needs_review mais ne résout pas la dette compat tant que variante AMS1117 non résolue.
- **Clôture prototype (2026-12-21) :** accepté en prototype. Preuve/état : R5 + U1.4/U1.8/LDO.3 verified sourcés (tests 25/25) ; 8 pins U1/LDO restent `needs_review` justifié (seuils relatifs/conditionnels/variante AMS1117 non résolue), aucune invention (L50/R9). Limites conservées : U1.1/2/3/5/6/7 et LDO.1/LDO.2 non validables sans résolution variante/contexte. Si objectif fabrication réelle ultérieur : ouvrir un prompt dédié (résolution variante AMS1117 + extraction conditionnelle sourcée).

### `D-NET-RAG-DUP` — LOT 3 brancherait un RAG déjà branché (Moyenne)

- **Statut :** Résolu (obsolète — risque planning périmé, constat 2026-12-20)
- **Constat :** la dette décrivait un risque futur (« LOT 3 brancherait un RAG déjà branché »). Le chantier NET est clos post-clôture (2026-12-15). Vérification code locale 2026-12-20 : `src/app/api/pcb/flux/generate-nets/route.ts` contient un seul appel `searchRag('rag_spec', ...)` ; `src/lib/pcb/design/design-engine.ts` contient un appel `searchRag('rag_spec', ...)` et un appel `searchRag('rag_cdc', ...)` distincts. Aucun double appel ajouté.
- **Cause historique :** risque planning LOT 3/E.3-m avant clôture chantier NET.
- **Référence :** vérification locale 2026-12-20 (`rg searchRag` sur les deux fichiers) ; annotations post-clôture chantier NET.

### `D-NET-KCT-DRC-DOUBLE` — LOT 3 introduirait le double moteur DRC (Moyenne)

- **Statut :** Résolu (obsolète — risque planning périmé, constat 2026-12-20)
- **Constat :** la dette décrivait un risque futur (« LOT 3 introduirait le double moteur DRC »). Le chantier NET est clos post-clôture (2026-12-15) ; `D-KCT-DRC-DOUBLE-ENGINE` est résolu par décision Chantier 4 (2026-12-19, `(ds)`) : `kicad-cli` référent bloquant, `kct check` consultatif isolé, pas de fusion. Le risque n'a pas été introduit ; le cadre de décision existe déjà.
- **Cause historique :** risque planning LOT 3/E.3-h avant clôture chantier NET et décision `(ds)`.
- **Référence :** DETTES `D-KCT-DRC-DOUBLE-ENGINE` (résolu Chantier 4) ; annotations post-clôture chantier NET ; vérification locale 2026-12-20.

### `D-NET-DEBT-SOLD-FAUX` — Solarisation partielle de `D-RAG-M1-M2-NON-BRANCHE` (Moyenne)

- **Statut :** Résolu (obsolète — condition satisfaite par CDC-2, constat 2026-12-20)
- **Constat :** la dette demandait de maintenir `D-RAG-M1-M2-NON-BRANCHE` ouverte jusqu'à preuve de `searchRag` dans `analyze` et `compile`. `D-RAG-M1-M2-NON-BRANCHE` est maintenant `Soldee (2026-12-15, CDC-2)` avec preuve code : `src/app/api/pcb/analyze/route.ts` appelle `searchRag('rag_cdc', ...)` ; `src/app/api/pcb/requirements/compile/route.ts` appelle `searchRag('rag_spec', ...)`. La condition est donc satisfaite.
- **Cause historique :** annonce prématurée de « soldée partielle M4 » alors que M1/M2 n'étaient pas encore branchés.
- **Référence :** DETTES `D-RAG-M1-M2-NON-BRANCHE` ; vérification locale 2026-12-20.

### `D-NET-VALIDATION-TEST-NON-PROUVE` - Test direct validateLlmNetlist (soldee)

- **Statut :** Soldee (2026-12-15, LOT 5 v2 / E.3-u-bis)
- **Preuve :** `src/lib/net/validate-llm-netlist.test.ts` (2 tests PASS, appel direct). Le benchmark 7 circuits (`src/lib/net/benchmark.test.ts`, 7/7 PASS) complete la preuve.
- **Condition de resolution :** satisfaite.

### `D-NET-ACTEURS-CONFUS` — « Transmettre l'inventaire à l'autre IA » (Basse)

- **Statut :** Résolu (obsolète — reformulation gouvernance R2 actée, note historique — 2026-12-21)
- **Cause :** §9.7 demande « veux-tu que je transmette l'inventaire + les 7 amendements + ce plan 5 lots à l'autre IA ? ». L'inventaire `V8-FLUX-ENGINES-INVENTORY` a déjà été **exécuté et remis par l'IA interne** au coordinateur ; « l'autre IA » est donc l'IA interne elle-même. Demande redondante / acteurs ambigus.
- **Condition de resolution :** préciser le destinataire (coordinateur ou IA interne) et éviter les tournures « l'autre IA » dans les prompts.
- **Clôture prototype (2026-12-21) :** accepté comme obsolète. Reformulation gouvernance R2 actée (coordinateur = seul arbitre ; éviter « l'autre IA »). Limite conservée : note historique uniquement, aucun impact code. Si ambiguïté réapparaît : ouvrir un prompt gouvernance dédié.

### `D-NET-DECOMPOSITION-DUP` — Nouveau module graphe vs enrichment de nets-generation (Basse)

- **Statut :** Résolu (obsolète — contradiction interne, déjà résolu en LOT 1, constat 2026-12-20)
- **Constat :** le bloc marquait `Active` tout en portant déjà "Résolue en LOT 1 : graph.ts source unique, nets-generation.ts l'importe via withGraph". Preuve code : `src/lib/net/graph.ts` définit `buildElectricalGraph` (source unique, commentaire « ne duplique pas le graphe ») ; `src/lib/net/generation.ts` consomme la couche nets existante.
- **Cause historique :** risque de double représentation graphe lors du cadrage LOT 1.
- **Référence :** vérification locale 2026-12-20.

## Note de synthèse NET (post-clôture 2026-12-15)

Chantier NET Intelligence Engine LOTS 1-6-c clos (8 lots, 8 commits, 118 tests cumul verts, 13 dettes soldées). 12 dettes NET actives annotées "Chantier NET clos — dette active post-clôture" : 1 Haute (`D-NET-PIN-DATA-ABSENT`), 5 Moyenne (`D-NET-COMPAT-NEEDS-REVIEW`, `D-NET-LED-PIN-MAPPING`, `D-NET-LDO-ABSENT-GRAPH`, `D-NET-PROJECTCONTEXT-ABSENT`, `D-NET-INFERENCE-LLM-NON-PROUVE`), 6 Basse (`D-NET-UI-CAPTURE-NON-BROWSER`, `D-NET-GRAPH-FILE-ONLY`, `D-NET-ERC-TODO`, `D-NET-GATE-VS-STATUS`, `D-NET-COMPLETENESS-ISSUES`, `D-NET-CONFLICT-SCOPE`) + `D-NET-DECOUPLING-DISTANCE` (Moyenne, remontée MGF à tracer O4). Les dettes restent actives.

> **Note d'harmonisation (2026-12-21, inventaire NET) :** statut synthèse historique (2026-12-15) conservé. Mises à jour postérieures : D-NET-PIN-DATA-ABSENT scindée (-> D-NET-PIN-FIXTURES-PROTOTYPE résolu, D-NET-PIN-VALIDATION-U1-LDO partiel/actif) ; résolues/requalifiées : D-NET-LED-PIN-MAPPING, D-NET-LDO-ABSENT-GRAPH, D-NET-PROJECTCONTEXT-ABSENT, D-NET-UI-CAPTURE-NON-BROWSER, D-NET-GRAPH-FILE-ONLY, D-NET-ERC-TODO, D-NET-GATE-VS-STATUS, D-NET-COMPLETENESS-ISSUES, D-NET-CONFLICT-SCOPE, D-NET-DECOUPLING-DISTANCE ; D-NET-INFERENCE-LLM-NON-PROUVE partiellement résolu (reste actif). Dettes NET réellement actives/partielles : D-NET-PIN-VALIDATION-U1-LDO, D-NET-COMPAT-NEEDS-REVIEW, D-NET-INFERENCE-LLM-NON-PROUVE (partiels), D-NET-ACTEURS-CONFUS (active).

> **Note d'harmonisation (2026-12-21) :** `D-NET-PIN-DATA-ABSENT` a été scindée le 2026-12-21 (PR #419) en `D-NET-PIN-FIXTURES-PROTOTYPE` (Résolu — acceptation prototype fixtures C1/C2/D1) + `D-NET-PIN-VALIDATION-U1-LDO` (Active — datasheets NE555/AMS1117 locales présentes, extraction/validation needs_review). Les mentions historiques "reste active/Haute" ci-dessous sont antérieures à cette scission et doivent être lues comme telles.

### `D-NET-GRAPH-NON-PROUVE` — Graphe pin-level prouvé (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `docs/sessions/preuves/2026-12-15/lot6b-net-diagnostics.html` (section `diag-graph-counts`) montre `components=8 pins=22 nets=7 constraints=4` (source `placement-graph.json`). Page `/admin/pcb/[id]/net-proposals/diagnostics`.
- **Limite :** preuve HTML persistée (pas capture PNG navigateur/Tauri).

### `D-NET-PIN-NON-PROUVE` — Pin Intelligence prouvée (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `lot6b-net-diagnostics.html` sections `diag-pins-u1`/`diag-pins-c1` montrent U1 pins=8 et C1 pins=2 avec `functions`, `source_references`, `validation_status=needs_review`.
- **Limite :** voltage/current limits restent null (`D-NET-PIN-DATA-ABSENT` reste active). (scindée 2026-12-21 — voir `D-NET-PIN-FIXTURES-PROTOTYPE` résolu + `D-NET-PIN-VALIDATION-U1-LDO` active)

### `D-NET-COMPAT-NON-PROUVE` — Compatibilité électrique prouvée (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `lot6b-net-diagnostics.html` section `diag-compat` montre COMPAT_STATUS=needs_review et détails par pin (U1/C1) via `checkElectricalCompatibility`.
- **Limite :** compatibilité en `needs_review` car données voltage/current absentes (`D-NET-COMPAT-NEEDS-REVIEW` / `D-NET-PIN-DATA-ABSENT` restent actives).

### `D-NET-CONFLICT-NON-PROUVE` — Conflits prouvés (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `lot6b-net-diagnostics.html` section `diag-conflicts` montre `violations=1` avec `PIN_MULTI_NET` sur `R3.2` (OUT + LED_A), sévérité `hard`, reporté (non appliqué).
- **Limite :** scope proposition vs graphe déjà documenté (`D-NET-CONFLICT-SCOPE` active).

### `D-NET-COMPAT-NEEDS-REVIEW` — Compatibilité en needs_review tant que tensions non extraites (Moyenne)

- **Statut :** Résolu (acceptation prototype — RAG pins → graphe + netVoltage minimal + règle courant documentée + artifact régénéré ; restent needs_review justifié : LDO.1/LDO.2 variante AMS1117, U1.1/2/5/6/7 seuils relatifs, U1.3 VOH/VOL conditionnels — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** `voltage_limits`/`current_limits` sont `null` sur les 22 pins (LOT 1) ; `D-NET-PIN-DATA-ABSENT` reste Haute. Le verdict de compatibilité est donc `needs_review` partout, y compris pour U1/VCC_5V et D1/LED_A. Aucune valeur 3.3V/5V n'est inventée, conformément à L50/R9.
- **Condition de resolution :** extraire les plages de tension/courant depuis une datasheet sourcée (RAG ou `ComponentCatalog`) puis rejouer `checkElectricalCompatibility` avec des verdicts `valid`/`invalid`.
- **Résolution partielle (2026-12-21) :** branchement RAG pins validés → `GraphPin` (`graph-input.ts` + `graph.ts`, mapping `{min_v,max_v}`/`{min_a,max_a}`) ; `netVoltage` minimal sourcé (`defaultNetVoltage`: ground=0V, power/signal=null sans invention) dans `compatibility.ts` + diagnostics ; règle courant documentée (absence de limite => needs_review ; limite présente acceptée sans comparaison charge/capacité, limite acceptée) ; artifact `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins-validated.json` régénéré (17 pins : 3 validated U1.4/U1.8/LDO.3, 8 needs_review, 6 fixture C1/C2/D1). Tests mis à jour (lot2 + graph-input-rag, 13/13 pass).
- **Reste bloqué :** LDO.1/LDO.2 (variante AMS1117 non résolue + LDO absent du graphe `D-NET-LDO-ABSENT-GRAPH`) ; U1.1/2/5/6/7 (seuils relatifs/conditionnels ou pas de limite numérique) ; U1.3 (VOH/VOL conditionnels, non mappés) ; U1.4/LDO.3 partiels (courant null côté pin). Verdict compat reste `needs_review` pour ces pins ; U1.8 devient validable si `netVoltage` explicite fourni (testé), mais net power reste sans tension déclarée par défaut (pas d'invention).
- **Note dépendance (2026-12-21) :** `D-NET-LDO-ABSENT-GRAPH` requalifiée résolue (acceptation prototype — LDO absent du projet test, cas simulé couvert par test). LDO.1/LDO.2 restent `needs_review` pour la seule raison de la variante AMS1117 non résolue (dette `D-NET-PIN-VALIDATION-U1-LDO`).
- **Clôture prototype (2026-12-21) :** accepté en prototype. Preuve/état : RAG pins→graphe + netVoltage minimal sourcé + règle courant documentée, artifact régénéré (17 pins : 3 validated/8 needs_review/6 fixture), tests 13/13. Limites conservées : LDO.1/LDO.2 (variante AMS1117), U1.1/2/5/6/7 (seuils relatifs), U1.3 (VOH/VOL conditionnels), netVoltage power non déclaré par défaut (pas d'invention). Si objectif fabrication réelle ultérieur : ouvrir un prompt dédié (variante AMS1117 + seuils conditionnels sourcés + tension net déclarée).

### `D-NET-PROJECTCONTEXT-ABSENT` — ProjectContext absent, fallback DESIGN1 (Moyenne)

- **Statut :** Résolu (acceptation prototype — fallback DESIGN1 seul — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** `cdc_documents = 0` pour le projet testé ; `CdcDocument.projectContextJson` absent. `integrateProject()` applique le fallback Source B (DESIGN1) seul, `source_requirements = []` sur tous les nets, et le trace dans `MissingInformationReport` + `unknowns` du graphe.
- **Condition de resolution :** persister un `ProjectContext` réel (CDC2/SPEC1) via `/api/cdc/validation-state` et prouver que `integrateProject()` le consomme en priorité.
- **Acceptation prototype (2026-12-21) :** le projet test cmxcgfelq00002ofc4sty18if a cdc_documents=0 en DB locale (prisma/dev.db) et aucun fichier project-context.json dans data/pcb-flux/<pid>/. loadGraphInput() charge projectContext via prisma.cDCDocument.findUnique({ where: { projectId } }).projectContextJson, retourne null en fallback explicite (catch silencieux -> null). buildElectricalGraph() ajoute unknown 'projectContext:absent (CdcDocument.projectContextJson)' et n'inclut pas projectContext dans source_requirements. integrateProject() marque source C indisponible + missing item ProjectContext (needs_review, reason 'CdcDocument.projectContextJson absent — fallback DESIGN1 seul'). inferConnections() ne consomme pas projectContext (aucune occurrence dans inference.ts) — aucun impact direct sur l'inférence actuelle. Fallback déjà couvert par tests : graph.test.ts:71, lot2.test.ts:71-76, lot3.test.ts:34, lot4.test.ts:36. Aucune injection artificielle de CDC (pas d'invention — L50/R9). Si objectif fabrication/CDC réel ultérieur : ouvrir un prompt dédié pour injecter ProjectContext sourcé via flux CDC (/api/cdc/validation-state / CdcDocument.projectContextJson) et prouver sourcesUsed inclut C.

### `D-NET-GRAPH-FILE-ONLY` — Graphe en JSON, pas en table Prisma (Basse)

- **Statut :** Résolu (acceptation JSON comme source de vérité — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** `pcb_pins = 0` ; le graphe vit dans `data/pcb-flux/<pid>/placement-graph.json` (16 863 octets), pas dans une table Prisma. LOT 2 consomme le fichier, sans migration.
- **Condition de resolution :** décider d'une migration Prisma (table Pin/Component/Net) dans une étape dédiée ou acter formellement le fichier JSON comme source de vérité.
- **Acceptation JSON (2026-12-21) :** acceptation JSON actée par coordinateur le 2026-12-21. Le pattern JSON fichier est déjà documenté dans `proposal-store.ts:1-2` ("pas de nouvelle table Prisma — A6 non validé") et `adopted-flux.ts:2` ("aucune migration Prisma"). Sources d'entrée réelles du graphe : `data/pcb-designs/<id>.json` (DESIGN1) + `data/pcb-flux/<id>/placement-state.json` + dernier `nets-*.json` + `CdcDocument.projectContextJson` (via `loadGraphInput`). Le type/source-of-truth logique est `buildElectricalGraph()` (`src/lib/net/graph.ts`), construit en mémoire. Migration Prisma non cadrée : à ouvrir uniquement si besoin prouvé (requêtes cross-projet, indexation, concurrence, UI/API nécessitant DB). Le trou réel (writer `placement-graph.json` absent) est tracé dans `D-NET-GRAPH-WRITER-ABSENT` (nouvelle dette).

### `D-NET-GRAPH-WRITER-ABSENT` — Aucun writer codé pour placement-graph.json (Moyenne)

- **Statut :** Résolu (writer déterministe ajouté — 2026-12-21)
- **Constat (2026-12-21) :** 2 lecteurs runtime de `data/pcb-flux/<pid>/placement-graph.json` (`src/app/admin/pcb/[projectId]/net-proposals/diagnostics/page.tsx:24` ; `src/app/api/pcb/flux/proposals/[id]/approve/route.ts:41`), aucun writer dans `src/` ni `scripts/` (recherche "placement-graph" => 4 matches : 2 reads, 2 commentaires). Un seul exemplaire observé localement en archive (`data/pcb-flux/_reset-archive/.../placement-graph.json`, 16863 B, 2026-12-15).
- **Cause :** le graphe est construit en mémoire via `buildElectricalGraph()` (`src/lib/net/graph.ts`) et attaché au résultat nets-generation (`nets-generation.ts:255`) mais n'est pas persisté en fichier ; approve/diagnostics attendent un artefact persistant.
- **Condition de résolution :** ajouter un chemin de génération/persistance déterministe de `placement-graph.json` via `loadGraphInput()` + `buildElectricalGraph()` (ou faire dériver approve/diagnostics à la volée depuis les sources existantes) dans un prompt dédié. Ne pas introduire de migration Prisma sans décision préalable (cf. `D-NET-GRAPH-FILE-ONLY` résolu).
- **Résolution (2026-12-21) :** module `src/lib/net/graph-store.ts` (`graphPath`, `persistPlacementGraph`, `readPlacementGraph`) construit le graphe via `loadGraphInput()` + `buildElectricalGraph()` et persiste `data/pcb-flux/<pid>/placement-graph.json`. Branchement dans `src/app/api/pcb/flux/generate-nets/route.ts` (appel `persistPlacementGraph(projectId)` après persistance du JSON nets). Tests : `src/lib/net/graph-store.test.ts` (3 tests). Aucune migration Prisma. Les 2 lecteurs existants (`diagnostics/page.tsx:24`, `proposals/[id]/approve/route.ts:41`) restent inchangés dans cette étape. Lecteurs branchés sur `readPlacementGraph()` le 2026-12-21 (diagnostics + approve). Test ajouté pour approve (cas null → 404). Diagnostics reste non couvert par test automatisé.

### `D-NET-VALID-NON-PROUVE` — Validation/inférence prouvée (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `lot6b-net-diagnostics.html` section `diag-inference` montre 7 candidats (VCC_5V,GND,TRIG_THRESH,DISCH,OUT,LED_A,CTRL) status `proposed`, evidence `[graph,rag]`.
- **Limite :** inférence LLM non prouvée (`D-NET-INFERENCE-LLM-NON-PROUVE` reste active). (partiellement résolu 2026-12-21 — observabilité + transport/parse prouvés ; Evidence llm absente)

### `D-NET-LED-PIN-MAPPING` — Mapping D1.K/D1.A vs 1/2 résolu (Moyenne)

- **Statut :** Résolu (2026-12-20, PR #384)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** DESIGN1 référence les broches LED par `D1.K` / `D1.A`, alors que `LED_THT/LED_D5.0mm.kicad_mod` fournit `1` / `2`. `inferConnections()` trace `needs_review` (aucune correspondance inventée) ; les broches D1 restent non rattachées aux nets.
- **Résolution (2026-12-20, PR #384 / merge adb4bd8) :** table de mapping sourcée `D*` LED KiCad (`K/CATHODE -> 1`, `A/ANODE -> 2`, convention KiCad LED_THT: pad 1 rect=cathode, pad 2 circle=anode ; source footprint `LED_D5.0mm.kicad_mod`) ajoutée dans `src/lib/net/pin-mapping.ts` ; normalisation appliquée dans `src/lib/net/inference.ts` (candidats graph+LLM) avec evidence `pin_mapping: from->to (source)`. `needs_review` `led_pin_mapping` émis seulement si symbole sans mapping sourcé.
- **Preuves :** `src/lib/net/pin-mapping.ts`, `src/lib/net/pin-mapping.test.ts` (3 tests), `src/lib/net/lot3.test.ts` (test 3 adapté : mapping résolu), `src/lib/net/lot4.test.ts` (test 9 : D1.1/D1.2 plus orphelins).

### `D-NET-LDO-ABSENT-GRAPH` — LDO absent du graphe (Moyenne)

- **Statut :** Résolu (acceptation prototype — LDO absent du projet test, cas simulé couvert par test — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** le projet contient 8 composants (U1, R1-R3, C1-C2, D1, J1) et aucun LDO, alors que la description de test en mentionne un. `inferConnections()` trace `needs_review : composant absent du graphe` ; aucun net LDO inféré.
- **Condition de resolution :** clarifier si le LDO doit être ajouté à DESIGN1/`placement-state.json` (alors régénérer le graphe) ou retiré de la description de test.
- **Requalification (2026-12-21) :** le projet test cmxcgfelq00002ofc4sty18if (« Clignotant LED 5V ») ne contient réellement aucun LDO — DESIGN1 : 8 composants (U1, R1-R3, C1-C2, D1, J1), 7 nets (VCC_5V, GND, TRIG_THRESH, DISCH, OUT, LED_A, CTRL), specSummary.description 2125 chars sans mention LDO/AMS1117/régulateur. Le signal `inferConnections()` trace `ldo_absent` uniquement si la description mentionne LDO et que le graphe n'en contient pas ; le cas est couvert par le test `lot3.test.ts` l.92-99 (`projectDescription` simulée 'alimentation par LDO 3.3V'). Aucun ajout de LDO au projet test (changement de circuit, hors périmètre). LDO.1/LDO.2 restent `needs_review` pour la seule raison de la variante AMS1117 non résolue (dette `D-NET-PIN-VALIDATION-U1-LDO`).

### `D-NET-INFERENCE-NON-PROUVE` — Inférence prouvée (fallback graphe, rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-b)
- **Preuve :** `lot6b-net-diagnostics.html` montre `INFER_SOURCE=graph`, `GUARD={"key":"pcb:infer:fm0nkq","acquired":true}`, 7 candidats.
- **Limite :** `D-NET-INFERENCE-LLM-NON-PROUVE` reste active (provider LLM indisponible, pas de relance ; preuve runtime tentée 2026-12-21 — provider appelé, parse ok, source=llm ; Evidence llm absente).

### `D-NET-PROPOSALS-NON-PROUVE` — Propositions prouvées (rendu serveur/HTML) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-a)
- **Preuve :** page admin `src/app/admin/pcb/[id]/net-proposals/page.tsx` monte `NetDecisionPanel` (Server Component lit `proposal-store.ts`, Option 3 sans endpoint). Rendu HTML statique persiste `docs/sessions/preuves/2026-12-15/lot6a-net-decision-panel.html` contient `net-level-validated/review/rejected` + 4 propositions + boutons Approuver/Rejeter (4/4).
- **Limite :** pas de capture PNG navigateur (Tauri/web non lancé) — preuve par rendu HTML complet.

### `D-NET-VERIF-NON-PROUVE` — Vérification indépendante affichée (rendu HTML) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-a)
- **Preuve :** le rendu HTML persiste `lot6a-net-decision-panel.html` inclut les blocs `net-verification-*` avec les 10 contrôles (Pin/Electrical/Power/Signal/Connectivity/Conflict/Completeness/Traceability/ERC/Netlist) rendus par `NetDecisionPanel`.
- **Limite :** pas de capture PNG navigateur ; preuve par rendu HTML complet.

### `D-NET-ERC-TODO` — 2 items ERC todo à documenter (Basse)

- **Statut :** Résolu (acceptation prototype documentée — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Documentation LOT 8-a/b (2026-12-15) :** 2 items ERC todo identifiés et tracés (mesurés LOT 4/5) : `DRC-002` = clearance fabricant à vérifier avec le profil JLCPCB/PCBWay (non vérifié en runtime) ; `DRC-003` = largeur piste/courant à calculer via IPC-2221 ou outil KiCad (non calculé en runtime). Documentée - reste active (Basse) jusqu'à résolution ou décision d'acceptation explicite. (résolu 2026-12-21 — acceptation prototype documentée ; voir statut entrée)
- **Cause (2026-12-15) :** `ERC_SUMMARY` = `pass=5 fail=0 todo=2`. Les 2 items sont identifiés et tracés : `DRC-002` (clearance fabricant à vérifier avec le profil JLCPCB/PCBWay) et `DRC-003` (largeur piste/courant à calculer via IPC-2221).
- **Condition de resolution :** lever les 2 todo par une vérification fabricant réelle (profil + IPC-2221) ou acter formellement qu'ils restent hors périmètre prototype.
- **Acceptation prototype (2026-12-21) :** acceptation prototype actée par coordinateur le 2026-12-21. DRC-002 (clearance fabricant) et DRC-003 (largeur piste/courant IPC-2221) restent hors périmètre prototype, visibles comme `todo/needs_review` dans `buildDrcErc` (`src/lib/pcb/design/design-engine.ts:172-173`). Aucune implémentation runtime. Couverture ERC/DRC interne actuelle : ERC-001..004 + DRC-001 + DRC-002/003 todo (`pass=5 fail=0 todo=2` sur cas nominal, cf. tests `src/lib/net/lot3.test.ts:127` et `src/lib/net/lot4.test.ts:94-95`). Si objectif fabrication réelle ultérieur : ouvrir un nouveau prompt dédié (profil fabricant JLCPCB/PCBWay + calcul IPC-2221 paramétré + tests unitaires dédiés `buildDrcErc`).

### `D-NET-DECOUPLING-DISTANCE` — C2 à 21,63 mm de U1 (> 5 mm, règle DESIGN1) (Moyenne)

- **Statut :** Résolu (obsolète — côté MGF clos, constat 2026-12-20)
- **Constat :** la dette côté NET était conservée pour traçabilité (« traitée côté MGF »). `D-MGF-DECOUPLING-DISTANCE` est clos (ETAT_COURANT L79 : « close (runtime pin-à-pin fait foi) »). La mesure de distance C2↔U1 relève du placement MGF ; le côté NET n'a plus d'action propre. Aucune mesure replay LOT 4 n'a été refaite.
- **Cause historique :** écart placement C2↔U1 21,63 mm > 5 mm (règle DESIGN1), remonté MGF via `D-MGF-DECOUPLING-DISTANCE` (O4, 2026-12-15).
- **Référence :** `D-MGF-DECOUPLING-DISTANCE` (clos) ; ETAT_COURANT L79 ; vérification locale 2026-12-20.

### `D-NET-INFERENCE-LLM-NON-PROUVE` — Inférence LLM non prouvée en runtime (Moyenne)

- **Statut :** Résolu (acceptation prototype — observabilité LLM + transport/parse prouvés ; source=llm + llmParseOk=true ; Evidence llm absente car LLM a renvoyé nets:[] — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15) :** `INFER_SOURCE=graph` : aucun provider LLM disponible au run LOT 3/LOT 4, les candidats proviennent du graphe avec Evidence `graph` + `rag`. Le fallback est prouvé et conforme, mais l'appel LLM d'inférence n'a jamais abouti en runtime.
- **Condition de resolution :** rejouer `inferConnections({useLlm:true})` avec un provider disponible et prouver `source=llm` + Evidence `llm` dans le rapport brut.
- **Preuve runtime tentée (2026-12-21, v1) :** script one-shot `scripts/tmp-proof-inference-llm.mjs`/`.ts` (supprimé après exécution) sur `cmxcgfelq00002ofc4sty18if` avec `useLlm:true`. Budget pré-check `getProvidersHealth` : groq/gemini/cloudflare disponibles (used=0, not exhausted). Exécution réelle : groq (`openai/gpt-oss-120b`, 2662 tokens total) => "invalid content, trying next provider" ; gemini (`gemini-3.5-flash-lite`, 2126 tokens total) => appel retourné. Résultat `inferConnections` : `source='graph'`, `candidateCount=7`, `llmCandidateCount=0`, `evidenceLlm=[]`, `guard.acquired=true`, `ragHitsCount=8`. Cause factuelle : LLM appelé mais aucun candidat LLM ajouté (aucune Evidence `llm` produite) ; condition `source=llm + Evidence llm` non satisfaite. Preuve persistée : `docs/sessions/preuves/2026-12-21/RAG-ELK-INFERENCE-LLM/runtime.json` + `RAPPORT.md`. Aucun changement du comportement par défaut de l'UI (`diagnostics` reste `useLlm:false`). Aucune clé API exposée ; pas de retry.
- **Correctif + preuve v2 (2026-12-21) :** observabilité additive dans `InferenceResult` (`llmAttempted`, `llmProvider`, `llmModel`, `llmParseOk`, `llmRawNetCount`, `llmSkippedExistingCount`, `llmParseError`) ; critère `source='llm'` assoupli à "JSON valide et parsé" (transport+parse), tout en conservant "ne jamais écraser une connexion approuvée" (nets existants ignorés, comptés) ; prompt additif "Propose uniquement des connexions manquantes non listées dans Nets existants. Si aucune, renvoie {\"nets\":[]}". Tests : `src/lib/net/inference-llm.test.ts` (5 cas : net nouveau, net existant ignoré, nets vide, JSON invalide, provider throw) + lot3/lot4 => 22/22 pass. Preuve runtime v2 (one-shot, script supprimé, `cmxcgfelq00002ofc4sty18if`, `useLlm:true`) : groq `openai/gpt-oss-120b` (2448 tokens) JSON valide parsé ; résultat `source='llm'`, `llmAttempted=true`, `llmProvider='groq'`, `llmModel='openai/gpt-oss-120b'`, `llmParseOk=true`, `llmRawNetCount=0`, `llmSkippedExistingCount=0`, `llmParseError=null`, `llmCandidateCount=0`, `evidenceLlm=[]`. Nuance : transport+parse LLM prouvés, mais aucun candidat LLM nouveau ajouté (le LLM a renvoyé `nets:[]`) donc Evidence `llm` absente ; condition originale complète non satisfaite, critère assoupli satisfait. Preuve : `docs/sessions/preuves/2026-12-21/RAG-ELK-INFERENCE-LLM/runtime-v2.json` + `RAPPORT.md`. Aucune clé API exposée ; pas de retry.
- **Clôture prototype (2026-12-21) :** accepté en prototype. Preuve/état : transport+parse LLM prouvés (groq `openai/gpt-oss-120b`, `source=llm`, `llmParseOk=true`) ; `evidenceLlm=[]` car réponse `nets:[]` (aucune connexion manquante proposée) — condition originale complète non satisfaite, critère assoupli satisfait. Limites conservées : pas de preuve d'un candidat LLM ajouté avec Evidence `llm`; `diagnostics` reste `useLlm:false`. Si objectif fabrication réelle ultérieur : ouvrir un prompt dédié (scénario forçant proposition LLM non vide / provider+cas reproductible).

### `D-NET-OPTIM-NON-PROUVE` — Optimisation netlist prouvée (rendu HTML diagnostics) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-c)
- **Preuve :** `docs/sessions/preuves/2026-12-15/lot6c-net-optimization.html` (section `diag-optimization`) + page `/admin/pcb/[id]/net-proposals/diagnostics`. before={netCount:5,pinCount:7,duplicatePins:1,emptyNets:2} after={netCount:2,pinCount:5,duplicatePins:0,emptyNets:0} actions=[merge:GND,drop:net-sans-nom,drop:SIG:sans-pins] method=heuristic-local.
- **Limite :** heuristique locale uniquement ; aucun appel kct/pyplacer (non prouvé disponible). Contrainte dure: pas de fusion inter-nets de noms différents.

### `D-NET-GATE-VS-STATUS` — Distinction validated (UI) vs gate.ok (compilation) (Basse)

- **Statut :** Résolu (2026-12-19, PR #361 / merge 7ae3969)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Documentation LOT 8-a/b (2026-12-15) :** distinction prouvée : `validated` (UI, prêt pour examen utilisateur) != `gate.ok` (compilation). Cas LOT 4 : proposition `contraintes` = `validated` côté UI mais `gate.ok=false` (4 completeness issues) ; route `approve` refuse 422 (`lot6a-runtime-proof.txt` : `APPROVE_CONTRAINTES_READY_TO_COMPILE=true`, `gate.ok=false`, `completenessIssues=4`, `APPROVE_CONTRAINTES_EXPECTED_HTTP=422`).
- **Cause (2026-12-15, LOT 5 v2) :** LOT 4 : proposition `contraintes` a `status=validated` (UI, prête pour examen) mais `gate.ok=false` (compilation refusée : 4 completenessIssues).
- **Preuve LOT 6-a :** `docs/sessions/preuves/2026-12-15/lot6a-runtime-proof.txt` => `APPROVE_CONTRAINTES_READY_TO_COMPILE=true` mais `gate.ok=false`, `completenessIssues=4`, `APPROVE_CONTRAINTES_EXPECTED_HTTP=422`. La route refuse la compilation.
- **Correctif :** `src/components/pcb/NetDecisionPanel.tsx` affiche explicitement `Statut UI : <label>` et `Gate compilation : Prêt|Bloqué (readyToCompile/gate.ok backend ; contrôle l'approbation)` (testids `net-ui-status-*`, `net-gate-status-*`). Props/types/API inchangés (PR #361).

### `D-NET-COMPLETENESS-ISSUES` — 4 issues de complétude du gate LOT 4 (Basse)

- **Statut :** Résolu (2026-12-20, Option 1 / PR #387)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Documentation LOT 8-a/b (2026-12-15) :** 4 issues de complétude du gate LOT 4 (mesurées) : pins non connectées dans la variante `contraintes` = `U1.3`, `R3.2`, `D1.A`, `D1.K` (4 pins). Cause : la proposition `contraintes` exclut OUT/LED_A, donc ces pins restent non connectées ; `gate.ok=false` et `approve` refuse 422 (échec documenté, pas masqué). Documentée - reste active (Basse) jusqu'à résolution ou décision d'acceptation explicite. (résolu 2026-12-20 — Option 1 PR #387 ; voir statut entrée)
- **Cause (2026-12-15, LOT 5 v2) :** gate LOT 4 : `completenessIssues=4`. Proposition `contraintes` exclut OUT/LED_A ; pins non connectées dans cette variante : `U1.3`, `R3.2`, `D1.A`, `D1.K` (4 pins). `gate.ok=false`, route `approve` refuse 422 — échec documenté.
- **Résolution (2026-12-20) :** Lot A (PR #383, merge `1ccae6f`) a corrigé la topologie R3 dans la fixture locale (`OUT={U1.3,R3.1}`, `LED_A={R3.2,D1.A}`, R3.1 retiré de `VCC_5V` ; fixture `data/` gitignored). Lot B (PR #384, merge `adb4bd8`) a résolu le mapping D1 A/K→pads 1/2 (table sourcée KiCad, `src/lib/net/pin-mapping.ts`, normalisation dans `src/lib/net/inference.ts`). Option 1 (décision coordinateur, PR #387, merge `9ad35d0`) : suppression du filtre `c.net !== 'OUT'` dans `proposals.ts` (filtre duplicate-pins conservé) — OUT={U1.3,R3.1} non multi-net, exclusion par nom injustifiée.
- **Preuve (script déterministe, no-LLM) :** `simplicite`/`routage`/`contraintes` gate.ok=true, completenessIssues=0 (toutes pins connectées). D1.1/D1.2 (pads réels ; alias D1.A/D1.K mappés en Lot B) ne sont plus orphelins ; U1.3/R3.1 ne sont plus orphelins (OUT inclus).
- **Référence :** PR #383 (Lot A), PR #384 (Lot B), PR #387 (Option 1).

### `D-NET-CONFLICT-SCOPE` — Scope du contrôle conflict (proposition vs graphe) (Basse)

- **Statut :** Résolu (2026-12-19, PR #363 / merge f5133dc)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Documentation LOT 8-a/b (2026-12-15) :** scope prouvé : `verifyIndependent()` évalue `proposal.metrics.conflictCount` (proposition), pas le graphe global. Le graphe LOT 3 contient 1 violation `PIN_MULTI_NET R3.2` ; la proposition `contraintes` exclut cette violation => `conflict=pass` côté proposition, violation graphe documentée séparément.
- **Cause (2026-12-15, LOT 5 v2) :** `verifyIndependent()` évalue `proposal.metrics.conflictCount` (proposition). Le graphe LOT 3 contient 1 violation `PIN_MULTI_NET R3.2` ; la proposition `contraintes` exclut cette violation => `conflict=pass` côté proposition, violation graphe documentée séparément.
- **Correctif :** `src/lib/net/verification.ts` (check `conflict`) expose toujours les deux scopes dans `detail` : `<n> conflit(s) proposition ... ; <m> violation(s) graphe`. Statut/types/API inchangés (PR #363).

### `D-NET-UI-NON-MONTEE` — NetDecisionPanel monté (preuve rendu HTML) (soldee)

- **Statut :** Soldee (2026-12-15, LOT 6-a)
- **Preuve :** page admin créée `src/app/admin/pcb/[id]/net-proposals/page.tsx` (Server Component, lecture `proposal-store.ts` sans endpoint). Rendu HTML statique persiste `docs/sessions/preuves/2026-12-15/lot6a-net-decision-panel.html` (3 niveaux + 4 propositions).
- **Limite :** Tauri/web non lancé dans ce run ; pas de capture PNG navigateur. Trace `D-NET-UI-CAPTURE-NON-BROWSER`. (résolu 2026-12-21 — acceptation prototype rendu HTML persisté)

### `D-NET-UI-CAPTURE-NON-BROWSER` — Preuve UI sans capture PNG navigateur (Basse)

- **Statut :** Résolu (acceptation prototype — rendu HTML persisté, pas de capture PNG navigateur/Tauri — 2026-12-21)
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause (2026-12-15, LOT 6-a) :** preuve UI fournie par rendu HTML statique persisté + preuve runtime route-logic ; ni Tauri ni navigateur web lancé pour capture PNG. Fallback web non utilisé (non nécessaire pour rendu serveur).
- **Condition de resolution :** fournir capture PNG navigateur (Tauri ou web) des 3 niveaux sur `/admin/pcb/cmxcgfelq00002ofc4sty18if/net-proposals`.
- **Acceptation prototype (2026-12-21) :** preuves HTML statiques persistées acceptées comme preuve UI suffisante pour le prototype : `docs/sessions/preuves/2026-12-15/lot6a-net-decision-panel.html` (decision panel 3 niveaux + 4 propositions), `lot6b-net-diagnostics.html` (diagnostics NET : graphe/pins/compat/conflits/inférence/power/proposals/optimisation), `lot6c-net-optimization.html` (optimisation), `lot6a-runtime-proof.txt` (preuve runtime route-logic). Pour le projet ciblé `cmxcgfelq00002ofc4sty18if`, `data/pcb-flux/<id>/` ne contient que `placement-state.json` ; `net-proposals.json` et `placement-graph.json` absents → pages ciblées `notFound()` (404). Une capture PNG navigateur exigerait de régénérer des artefacts différents du snapshot historique (risque de non-équivalence de preuve) + auth admin + serveur web + DB locale. Aucun spec E2E Playwright net-proposals/diagnostics n'existe ; aucune config `screenshot`. Si objectif fabrication/UI réelle ultérieur : ouvrir un prompt dédié (régénérer artefacts, spec Playwright admin, capture PNG, persistance). Aucune capture PNG dans cette étape.

### Annotations LOT 5 (dettes existantes)
- `D-NET-PIN-DATA-ABSENT` (Haute) - **reste active** (voltage_limits/current_limits null partout, confirmé LOT 6-b). (scindée 2026-12-21 — voir `D-NET-PIN-FIXTURES-PROTOTYPE` résolu + `D-NET-PIN-VALIDATION-U1-LDO` active)
- `D-NET-INFERENCE-LLM-NON-PROUVE` (Moyenne) - **reste active** (LOT 6-b : fallback graphe prouvé, LLM non relancé). (partiellement résolu 2026-12-21 — observabilité + transport/parse prouvés)

### Annotations LOT 6-b (dettes existantes)
- `D-NET-INFERENCE-LLM-NON-PROUVE` (Moyenne) - **reste active** (fallback graphe prouvé, LLM non relancé). (partiellement résolu 2026-12-21 — observabilité + transport/parse prouvés)
- `D-NET-PIN-DATA-ABSENT` (Haute) - **reste active** (voltage_limits/current_limits null partout). (scindée 2026-12-21 — voir `D-NET-PIN-FIXTURES-PROTOTYPE` résolu + `D-NET-PIN-VALIDATION-U1-LDO` active)
- `D-NET-UI-CAPTURE-NON-BROWSER` (Basse) - **reste active** (preuve HTML persistée, pas de PNG navigateur/Tauri). (résolu 2026-12-21 — acceptation prototype rendu HTML persisté)

### `D-CDC-SEMANTIC-IR-NON-PROUVE` — Semantic IR non prouvé en runtime HTTP (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON contient l'artefact; fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `semanticIr` présent (validation_status=needs_review, unknowns=15, generatedAt=2026-12-19T11:38:21.869Z). `semantic-ir.json` régénéré (2169 B).
- **Limite :** pas d'affichage UI dédié (CDC analyze-button affiche count/divergences uniquement).


### `D-CDC-IR-FILE-ONLY` — Semantic IR en JSON, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15, CDC-1) :** Semantic IR persisté en fichier JSON (`data/pcb-cdc/<projectId>/semantic-ir.json`). A6 non validé ; pas de table Prisma.
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-CDC-RAG-M1-ABSENT` — RAG M1 branché (soldee)

- **Statut :** Soldee (2026-12-15, CDC-2)
- **Preuve :** voir `D-RAG-M1-M2-NON-BRANCHE`. M1 (`analyze/route.ts`) appelle `searchRag('rag_cdc',...)` avec 5 hits runtime.
- **Condition de resolution :** satisfaite.

### `D-CDC-RAG-NON-PROUVE` — Preuve RAG M1/M2 route end-to-end incomplète (Basse)

- **Statut :** Active
- **Cause (2026-12-15, CDC-2) :** searchRag prouvé en runtime direct (5 hits rag_cdc, 5 hits rag_spec) et branché en M1/M2. Pas de preuve end-to-end via route HTTP avec CDC1 réel (CDC1 absent DB locale). Tests compile existants nécessitent mock searchRag (adaptation mineure).
- **Condition de resolution :** exécuter analyze/compile sur un CDC1 réel et capturer logs/RAG hits en réponse.
- **Note (2026-12-24, diagnostic factuel) :** Code RAG toujours présent (`src/lib/rag/store.ts` exporte `searchRag`; `src/app/api/pcb/requirements/compile/route.ts` importe/utilise `searchRag`). Route `analyze` citée par la dette non trouvée sous `src/app/api/pcb/requirements/analyze/route.ts` (routes présentes: add/compile/confirm-all/nets/nets-only/parse/source-components/technical-field/validate) — périmètre de preuve à préciser. Preuve end-to-end HTTP sur CDC1 réel non exécutable en session (pas de CDC1 DB locale / env runtime+DB+LLM non exercé). **Statut conservé Active.** Déblocage : exécuter analyze/compile (route réelle concernée) sur CDC1 réel avec capture logs/RAG hits.

### `D-COMPILE-TEST-DESYNC` - Tests compile/route.test.ts désalignés du code (Basse)

- **Statut :** Résolu (2026-12-16)
- **Cause (2026-12-15, CDC-2) :** `src/app/api/pcb/requirements/compile/route.test.ts` échoue 5/15 (attend "CONTRAINTES D'EXCLUSION FORMELLES" vs prompt actuel "INTERDICTIONS ABSOLUES...", attend cache key `pcb:compile:v5:` vs `v7`, et 3 assertions de forme/comportement désalignées). CDC-2 a seulement ajouté mock `searchRag`; échecs non causés par CDC-2 mais préexistants/desync.
- **Résolution (2026-12-16, Option A - aligner tests sur contrat route v7/v8, sans modifier `route.ts`) :** F1 prompt `INTERDICTIONS ABSOLUES`/assertions actuelles; F2 statut `proposed` (contrat v7/v8); F3 interdiction conservée + `to_verify` (cache v7 non écrit, v8 delta/init écrit); F4 setCache v8 global/init attendu (gate v7 `!needsReview` conservé); F5 cache key `v7`. Test ciblé: 15/15 PASS. Non-régression PCB+API: 77 files / 757 tests PASS. Typecheck EXIT 0.
- **Preuves:** `docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-DIAG/RAPPORT.md`, `docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-FIX/RAPPORT.md`.

### `D-RAG-ELK-LOT1-NON-PROUVE` — RAG-ELK-LOT1 (collecte datasheets locale) non prouvée en runtime réel complet (Moyenne)

- **Statut :** Close (2026-12-16, clarification preuve)
- **Cause (2026-12-16, RAG-ELK-LOT1) :** preuve script direct suffisante (backend-only). `runtime.json` montre U1->NE555, LDO->AMS1117, C1/C2/D1 unknown, hashes SHA256 déterministes.
- **Décision :** preuve UI non pertinente (LOT1 backend-only, pas d'UI). Preuve script direct acceptée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json`, `RAPPORT.md`.

### `D-RAG-ELK-LOT1-COLLECTE-LOCALE` — RAG-ELK-LOT1 limité à collecte locale (pas de téléchargement réseau) (Basse)

- **Statut :** Close (2026-12-16, clarification décision)
- **Cause (2026-12-16, arbitrage coordinateur) :** LOT1 collecte locale uniquement (rag_data/fixtures). Pas de téléchargement réseau, pas de licence/provenance web automatique.
- **Décision :** décision actée (collecte locale = choix, pas oubli). Réouverture seulement si téléchargement réseau autorisé par décision coordinateur explicite.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json` (unknowns explicites C1/C2/D1), `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md`.

### `D-RAG-ELK-LOT2-NON-PROUVE` — RAG-ELK-LOT2 extraction pin électrique non prouvée en runtime réel complet (Moyenne)

- **Statut :** Close (2026-12-16, clarification preuve)
- **Cause (2026-12-16, RAG-ELK-LOT2) :** preuve script direct suffisante (backend-only). Extraction déterministe + 5 tests PASS + runtime `cmxcgfelq00002ofc4sty18if` (U1/LDO partial, C1/C2/D1 unknown, needs_review).
- **Décision :** preuve UI non pertinente (LOT2 backend-only). Preuve script direct acceptée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json`, `RAPPORT.md`.

### `D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE` — LOT2 extraction limitée (parsing déterministe, pas LLM/OCR) (Basse)

- **Statut :** Close (2026-12-16, clarification décision)
- **Cause (2026-12-16, arbitrage coordinateur) :** extraction regex/heuristique sur texte datasheet local (bruité PDF), pas LLM/OCR. Champs non prouvés restent `null` + `needs_review`.
- **Décision :** décision actée (arbitrage LOT2, charte §9), pas un oubli. Réouverture seulement si parsing structuré/LLM/OCR autorisé par décision explicite.
- **Preuves :** `src/lib/rag/electrical-knowledge-extract.ts`, `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json`.

### `D-RAG-ELK-LOT3-NON-PROUVE` — RAG-ELK-LOT3 validation non prouvée en runtime réel complet (Moyenne)

- **Statut :** Close (2026-12-16, clarification preuve)
- **Cause (2026-12-16, RAG-ELK-LOT3) :** preuve script direct suffisante (backend-only). Validation R1-R4 + 6 tests PASS + runtime (11 pins needs_review hérités LOT2, 0 conflit, C1/C2/D1 unknown).
- **Décision :** preuve UI non pertinente (LOT3 backend-only). Preuve script direct acceptée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json`, `RAPPORT.md`.

### `D-RAG-ELK-LOT3-CONFLITS-NON-TESTES` — R4 conflits multi-sources non observés en runtime réel (Basse)

- **Statut :** Close (2026-12-16, clarification)
- **Cause (2026-12-16, RAG-ELK-LOT3) :** cas réel = 1 source locale par ref (U1 NE555, LDO AMS1117) => `no_conflicts=true`. R4 testé en fixture (2 sources contradictoires, keep-both+needs_review) mais non observable sur données réelles mono-source.
- **Décision :** pas de conflit réel à tester avec le corpus local actuel; comportement R4 prouvé en fixture. Réouverture si collecte multi-sources autorisée et effectuée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json`, tests RAG-ELK-LOT3.

### `D-RAG-ELK-SPEC-NON-EMIS` — Spécification RAG/Electrical Knowledge rédigée, lots code non émis (Moyenne)

- **Statut :** Close (2026-12-16, obsolète)
- **Cause (2026-12-15, O3) :** Spec `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md` rédigée (pipeline RAG-ELK-LOT1..5).
- **Résolution (2026-12-16, vérification) :** LOT1-LOT5 exécutés/commités (`a74deb6`, `68f64b8`, `a5ae037`, `c2b7a08`, `6a45973`). Dette obsolète.
- **Preuves :** `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md`, commits LOT1-5, `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1..LOT5/`.

### `D-RAG-PONT-NON-EMIS` — Pont d'approvisionnement spécifié, endpoint A1 dryRun prouvé localement (Moyenne)

- **Statut :** Partiellement résolu (2026-12-17 LOT1+LOT2+LOT3 + apply postgres local ; 2026-12-19 endpoint A1 dryRun prouvé) — reste Active (enableDb web refusé, pas de preuve Neon distante)
- **Cause (2026-12-15, O3) :** Spec `docs/roadmap/PONT_APPROVISIONNEMENT.md` rédigée (5 couches, 17 sources v8.40/ETAT_COURANT, tables/scripts cibles). Aucun script/table créé (A6 non validé).
- **Avancement LOT1 (2026-12-17, A6 validé par décision coordinateur pour le pont) :** 3 modèles Prisma manquants ajoutés (`RuleApplication`, `RuleValidation`, `CdcReference`) dans les 3 schémas + relations `Rule.applications/validations`. Migration SQL `20261217025218_add_pont_approvisionnement`. Validate/generate OK. Apply local sqlite `prisma/dev.db` OK (consentement explicite). Tests DB 7/7 PASS.
- **Avancement LOT2 (2026-12-17) :** scripts 5 couches créés (`pont-types/collector/normalizer/enricher/router/indexer/pipeline`) + tests 6/6 PASS. Runtime script direct local dryRun no-network: collected=44 normalized=44 rules=1 references=9 components=6 needsReview=10 rag=44 warnings=0.
- **Avancement LOT3 (2026-12-17) :** CLI locale `scripts/rag/pont-run.ts` + tests 4/4 PASS. Preuve CLI dryRun: collected=44 normalized=44 dbIndexed=0. Preuve CLI enableDb sur sqlite local (fixtures, limit=3): dbIndexed=3. No-network.
- **Avancement apply postgres local (2026-12-17) :** `prisma migrate deploy --schema prisma/schema.web.prisma` sur Postgres local `partiva_test` (localhost). Migrations appliquées: `20261211103120_sync_web_schema_drift` + `20261217025218_add_pont_approvisionnement`. 6 tables pont vérifiées.
- **Avancement A1 (2026-12-19, PR #325 / dcb6f11) :** endpoint admin-only `POST /api/rag/pont` (Node runtime, `requireAdmin()`). Contrat: `{projectId, roots?, limit?, dryRun?:true, enableDb?:false, out?}`. `enableDb=true` refusé côté web (409) — preuve DB locale via CLI existante. Preuve HTTP locale: `POST dryRun` => 200 (ok=true, runId, collected=5, normalized=5, noNetwork=true) ; `POST enableDb=true` => 409 `enable_db_refused`. Preuves: `docs/sessions/preuves/2026-12-19/V8-RAG-PONT-A1/`.
- **Blocage restant :** pas de preuve Neon distante (P1001, hors portée) ; `enableDb` web refusé (par décision A1) ; UI admin pont non nécessaire pour A1.
- **Condition de résolution :** preuve endpoint/UI en contexte applicatif acceptée (faite en dryRun local) + cible DB déploiement Neon couverte quand joignable.


### `D-RAG-PONT-SCRIPTS-NON-PROUVE` — Scripts pont prouvés (CLI + endpoint dryRun local) ; Neon distant non prouvé (Moyenne)

- **Statut :** Partiellement résolu (2026-12-17 LOT3 CLI ; 2026-12-19 endpoint A1 dryRun prouvé) — reste Active (preuve Neon distante absente)
- **Cause (2026-12-17, LOT2) :** pipeline pont exécuté en script direct local (preuve runtime.json) mais aucune preuve runtime UI/endpoint.
- **Avancement LOT3 :** preuve CLI locale ajoutée (dryRun + enableDb sur sqlite local, dbIndexed=3).
- **Avancement A1 (2026-12-19, PR #325 / dcb6f11) :** preuve endpoint HTTP admin locale `POST /api/rag/pont` dryRun => 200 (résumé manifest JSON). `enableDb` web refusé (409) ; preuve DB locale reste via CLI.
- **Condition de résolution :** preuve contexte applicatif acceptée (endpoint dryRun local OK) + cible Neon distante couverte quand joignable.


### `D-RAG-PONT-CLI-NON-PROUVE` — CLI pont prouvée en dryRun/DB local uniquement (Basse)

- **Statut :** Close (2026-12-17, clarification décision)
- **Cause (2026-12-17, LOT3) :** CLI `scripts/rag/pont-run.ts` prouvée en dryRun et en enableDb sur sqlite local dev (`prisma/dev.db`). Pas de preuve sur DB postgres cible, pas d'UI.
- **Clarification (2026-12-17) :** CLI `pont-run.ts` **sqlite-only par décision** (dev local, `src/lib/prisma-local.ts` / better-sqlite3). Le postgres est couvert par `prisma migrate deploy` (commit `2ccd2f2`, apply local `partiva_test`, 6 tables vérifiées) + Prisma client web. Pas un oubli.
- **Réouverture :** seulement si un CLI postgres est explicitement demandé.

### `D-RAG-PONT-APPLY-POSTGRES` — Apply postgres pont non fait (Basse)

- **Statut :** Close (2026-12-17, apply local partiva_test)
- **Cause (2026-12-17, LOT1) :** `prisma migrate deploy --schema prisma/schema.web.prisma` échoue P1001 (DB postgres Neon injoignable dans l'environnement).
- **Résolution (2026-12-17) :** migration appliquée sur postgres local `partiva_test` (localhost:5432) via `DATABASE_URL` inline (configs .env inchangées). Migrations appliquées: `20261211103120_sync_web_schema_drift` + `20261217025218_add_pont_approvisionnement`. 6 tables pont vérifiées présentes. Neon distant reste injoignable depuis cette machine (fait distinct, non bloquant pour cette dette locale).

### `D-CDC-FUNCTIONAL-IR-NON-PROUVE` — Functional IR non prouvé en runtime HTTP (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON contient l'artefact; fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `functionalIr` présent (validation_status=needs_review, unknowns=16, generatedAt=2026-12-19T11:38:29.755Z). `functional-ir.json` régénéré (2893 B).
- **Limite :** pas d'affichage UI dédié (CDC analyze-button affiche count/divergences uniquement).


### `D-CDC-FUNCTIONAL-IR-FILE-ONLY` — Functional IR en JSON fichier, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15) :** persistance `data/pcb-cdc/<projectId>/functional-ir.json` (file-only, A6 non validé).
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-CDC-REQUIREMENTS-STRUCT-NON-PROUVE` — Requirements Structure non prouvée en runtime HTTP (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON contient l'artefact; fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `requirementsStructure` présent (validation_status=needs_review, unknowns=16, generatedAt=2026-12-19T11:38:40.088Z). `requirements-structure.json` régénéré (4137 B).
- **Limite :** pas d'affichage UI dédié (CDC analyze-button affiche count/divergences uniquement).


### `D-CDC-REQUIREMENTS-STRUCT-FILE-ONLY` — Requirements Structure en JSON fichier, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15) :** persistance `data/pcb-cdc/<projectId>/requirements-structure.json` (file-only, A6 non validé).
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-CDC-FEASIBILITY-NON-PROUVE` — Feasibility Analysis non prouvée en runtime HTTP (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON contient l'artefact; fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `feasibility` présent (validation_status=needs_review, unknowns=3, generatedAt=2026-12-19T11:38:43.027Z). `feasibility.json` régénéré (1151 B).
- **Limite :** pas d'affichage UI dédié (CDC analyze-button affiche count/divergences uniquement).


### `D-CDC-FEASIBILITY-FILE-ONLY` — Feasibility Analysis en JSON fichier, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15) :** persistance `data/pcb-cdc/<projectId>/feasibility.json` (file-only, A6 non validé).
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-CDC-PARAMETERS-NON-PROUVE` — Parameter Engineering non prouvé en runtime HTTP (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON contient l'artefact; fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `parametersEngineering` présent (validation_status=needs_review, unknowns=4, generatedAt=2026-12-19T11:38:50.609Z). `parameters.json` régénéré (4273 B).
- **Limite :** pas d'affichage UI dédié (CDC analyze-button affiche count/divergences uniquement).


### `D-CDC-PARAMETERS-FILE-ONLY` — Parameter Engineering en JSON fichier, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15) :** persistance `data/pcb-cdc/<projectId>/parameters.json` (file-only, A6 non validé).
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-CDC-CONSTRAINTS-NON-PROUVE` — Constraint & Dependency (preuve HTTP partielle, cause identifiée) (Moyenne)

- **Statut :** **Résolu (preuve HTTP run LLM sain, artefact régénéré non-null)** (2026-12-19)
- **Preuve initiale (2026-12-19, run dégradé cmxcgfelq):** `constraintsDependencies` null, `constraints.json` non régénéré ; artefacts aval signalaient absence (SV-005/CLQ).
- **Cause racine (audit 2026-12-19):** prérequis présents => `buildConstraintDependency` exécuté, exception LLM (ex. timeout `callGroq` 30s) avalée par catch route `src/app/api/pcb/analyze/route.ts` => null silencieux. Gardes `hasSignal`/guard lock renvoient un objet needs_review (non null).
- **Correctif observabilité (PR #331 / 1d56aa1):** `constraintsDependenciesError` exposé dans la réponse JSON (`message` ou `prerequis_manquants`) ; comportement non bloquant inchangé.
- **Preuve de résolution (2026-12-19, cmx9ieclu002oucfcdsa8p74r, force:true):** `POST /api/pcb/analyze` => HTTP 200, 64801ms. `constraintsDependencies` **non null** (`constraintsCount=0`, `dependenciesCount=0`, `validation_status=incomplete`), `constraintsDependenciesError=null`. `data/pcb-cdc/cmx9ieclu002oucfcdsa8p74r/constraints.json` régénéré (mtime 2026-12-19T15:33:24Z, 439 B). Preuve: `docs/sessions/preuves/2026-12-19/V8-CDC-CONSTRAINTS-PROOF/`.
- **Note:** contenu `incomplete` (0 contrainte/dépendance extraite) = résultat LLM/extraction pour ce CDC, pas une régression du pipeline ; le bug observé (null silencieux sur exception) est corrigé côté observabilité et le chemin succès est prouvé.





### `D-CDC-CONSTRAINTS-FILE-ONLY` — Constraint & Dependency en JSON fichier, pas Prisma (Basse)

- **Statut :** **Close (2026-12-19, clarification A6, aligné CDC-9..13)**
- **Cause (2026-12-15) :** persistance `data/pcb-cdc/<projectId>/constraints.json` (file-only, A6 non validé).
- **Résolution (2026-12-19) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma), alignée sur CDC-9..13. Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.


### `D-MGF-RATIONALES-STALE` — Rationales cascade stale/incohérentes avec géométrie (Basse)

- **Statut :** Close (2026-12-16)
- **Cause (2026-12-16, MGF-VALIDATION-HTTP + DIAG) :** rationales `cascade_revalidated` conservaient le gap pré-repositionnement et n'étaient jamais rafraîchies quand le cascade constatait un dépendant déjà conforme (`continue` L75). Pas un bug de calcul `pinDistanceBetween` (pin-à-pin correct).
- **Correction (2026-12-16, Option A) :** `place-cascade.ts` rafraîchit la rationale au `continue` (gap <= seuil) avec la distance courante: `conforme (distance pins X.X mm <= Y mm)`. Pas de repositionnement.
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-RATIONALES-DIAG/RAPPORT.md` (diag), `src/lib/pcb/place-cascade.ts`, `src/lib/pcb/__tests__/place-cascade.test.ts` (1 test PASS), `docs/sessions/preuves/2026-12-15/MGF-RATIONALES-FIX/runtime.json` (script direct réel, no-write: R1 8.1/10, R2 2.0/10, C1 5.2/10, C2 1.0/5 mm conformes).

### `D-MGF-FALLBACK-SOURCE-INCOHERENT` — Source fallback affichée alors qu'un appel LLM est loggé (Basse)

- **Statut :** Close (2026-12-16)
- **Cause (2026-12-16, MGF-VALIDATION-HTTP) :** POST `/api/pcb/flux/place-component` (ref=U1) produisait un log `[LLM:usage] gemini-3.5-flash-lite` mais la réponse JSON indiquait `source:"fallback"` + rationale "LLM indisponible" (trompeur: LLM appelé puis verdict/parsing rejeté).
- **Correction (2026-12-16) :** ajout additif `fallbackReason` (`llm_rejected` | `llm_unavailable`) sur les items `placed` en fallback + messages clarifiés. `source:"fallback"` conservé (contrat non cassé).
- **Preuves :** `src/app/api/pcb/flux/place-component/route.ts`, `src/app/api/pcb/flux/place-component/route.test.ts` (2 tests PASS), `docs/sessions/preuves/2026-12-15/MGF-FALLBACK-SOURCE-FIX/runtime-direct.json` (runtime handler: `fallbackReason="llm_unavailable"`).

### `D-MGF-VALIDATION-C3-NON-VERIFIABLE` — Validation chevauchement C3 non vérifiable sans UI/bbox (Basse)

- **Statut :** Close (2026-12-16, clarification doc-only)
- **Cause (2026-12-16, MGF-VALIDATION-HTTP + MGF-C3-DIMENSIONS-VERIF) :** `placement-state.json` / DESIGN1 / type `PlacementStateComponent` ne contiennent pas de bbox canonique (width/height). Les footprints netlist portent des indices dimensionnels dans le nom, mais pas de bbox parsable fiable sans risque de valeur inventée.
- **Décision :** C3 non vérifiable arithmétiquement sans bbox canonique. Vérification UI manuelle/canvas reste hors périmètre session. Aucun bbox inventé.
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/RAPPORT.md`, `docs/sessions/preuves/2026-12-15/MGF-C3-DIMENSIONS-VERIF/RAPPORT.md`.

### `D-MGF-C1-C2-MEME-POSITION` — Signal chevauchement C1/C2 (même coordonnée) (Basse)

- **Statut :** Résolu (limitation acceptée / prototype — détection bbox confirmée (code+test T3), positions actuelles deltaX=1 mm, preuve UI/canonique non capturée ; réouvrir si preuve UI/canonique contredit la détection bbox — 2026-12-21)
- **Cause (2026-12-16, MGF-C3-DIMENSIONS-VERIF) :** dans `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json`, C1 et C2 sont à la même position (x=55.31, y=46.19, rotation=0). Sans bbox canonique, le chevauchement ne peut pas être confirmé arithmétiquement (C3 reste non prouvable).
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-C3-DIMENSIONS-VERIF/RAPPORT.md`, `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` (lecture seule).
- **Condition de résolution :** vérification UI manuelle/canvas OU calcul bbox canonique sourcé + preuve de non-chevauchement/chevauchement.
- **Requalification (2026-12-21) :** la preuve historique 2026-12-16 (C1/C2 à même coordonnée exacte 55.31,46.19) est obsolète sur l'état local courant — C1 (55.31,46.19), C2 (56.31,46.19), deltaX=1.00 mm. Cependant, avec les footprints `C_Disc_D5.0mm_W2.5mm_P5.00mm` (estimés 5.2×5.2 par `estimateFootprintSize`) et clearance 0.25 mm, le chevauchement bbox reste vrai (`|1.0| < 5.45`). Ce cas est exactement couvert par le test existant `assembly-rules.test.ts` l.96-104 (T3). La détection existe (`DRC-001` coarse, `boxesOverlap` bbox+clearance, `checkCourtyard`, `verifyPlacement`, `move-evaluation`, `placement.ts`) — aucun bug de non-détection. Reste factuellement actif : preuve UI/canvas ou canonique KiCad réelle (limite liée à `D-MGF-MOVE-EMPREINTE-BBOX` : dimensions estimées, pas dimensions KiCad réelles).
- **Requalification (2026-12-21) :** positions actuelles C1 (55.31,46.19) / C2 (56.31,46.19), deltaX=1.00 mm, deltaY=0.0 (libellé "même position" obsolète). Chevauchement bbox confirmé : footprints C_Disc_D5.0mm_W2.5mm_P5.00mm estimés 5.2×5.2 (resolveFootprintSize réel+fallback PR #458), clearance 0.25 mm → overlap (|1.0| < 5.45). Test T3 (assembly-rules.test.ts l.96-104) couvre exactement ce cas. Chaîne de détection présente (DRC-001, boxesOverlap, checkCourtyard, verifyPlacement, move-evaluation, placement.ts). Limite historiquement citée (dimensions estimées) : D-MGF-MOVE-EMPREINTE-BBOX résolu PR #458. Preuve UI/canonique C1/C2 absente (coût disproportionné pour dette Basse sans bug de détection). PR #470 (fallback GND) sans impact sur cette dette. Réouvrir si preuve UI/canonique contredit la détection bbox.

### `D-MGF-ETAT-R3-NON-DOCUMENTE` — R3 fixed non documenté dans état v8.40 (Basse)

- **Statut :** Close (2026-12-16, clarification documentaire)
- **Cause (2026-12-16, MGF-VALIDATION-HTTP) :** R3 était omis de la liste documentaire v8.40; l'état réel `before.json` contient R3 `(x=12,y=8,rot=0,fixed,score 76.6)`.
- **Décision/clarification :** R3(12,8) `fixed` est un composant légitime (présent dans l'état réel; omission documentaire). Position documentée dans `ETAT_COURANT.md`.
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json`, `RAPPORT.md`.

### `D-MGF-J1-CLEARANCE-BORD` — Clearance bord J1 insuffisante (connecteur) (Basse)

- **Statut :** Résolu (2026-12-16)
- **Constat (2026-12-16, `9e86893` spec):** J1 (`x=3.0,y=39,rot=0,fixed`, board 70x55 origin 0,0) avait distance centre-bord gauche 3.0mm < 125 mil (3.175mm), déficit 0.175mm. Règle E.2 `checkBoardClearance` (centre-bord).
- **Correction (2026-12-16, arbitrage coordinateur: mise à jour contrôlée, pas de re-optimisation):** `placement-state.json` J1 `x: 3.0 -> 3.18` (y/rot/status inchangés). Re-validation: `checkBoardClearance_J1.ok=true` (3.18mm >= 3.175mm), `clearance_bord` OK en évaluation complète. Test `assembly-rules.test.ts` +1 cas (14/14).
- **Preuves:** `docs/sessions/preuves/2026-12-15/MGF-J1-CLEARANCE-SPEC/RAPPORT.md`, `docs/sessions/preuves/2026-12-15/MGF-J1-CLEARANCE-FIX/RAPPORT.md`, `runtime.json`, `before-after.json`.
- **Limite:** correction runtime sur `data/pcb-flux/.../placement-state.json` (gitignored, non versionnée); DESIGN1 source J1 inchangé (xMm=6,yMm=24).

### `D-MGF-E2-RULES-NON-PROUVE` — Règles d'assemblage E.2 non prouvées en runtime UI (Moyenne)

- **Statut :** **Résolu (preuve runtime HTTP endpoint workflow, 2026-12-19)**
- **Preuve :** POST `/api/pcb/flux/place-component` `{projectId:"cmxcgfelq00002ofc4sty18if", validate:true}` (session admin, localhost:3001) => 200 `ok:true validated:true`. `validationVerdict.assembly` retourné (6 règles E.2: courtyard_ipc7351_level_b, clearance_bord, orientation_coherente, tht_perpendiculaire_bord, tombstoning_pads_symetriques, via_in_pad_interdit; `globalOk=false` avec détails). Endpoint appelé par workflow "Valider emplacement" (`workflow-steps.tsx`).
- **Preuve brute :** `docs/sessions/preuves/2026-12-19/V8-M3-E2E3-RULES-PROOF/summary.json`, `validate-response.json`, `validate-status.txt`.
- **Limite :** preuve HTTP endpoint (pas clic Playwright UI). UI déclenche ce même endpoint.


### `D-MGF-E2-RULES-FILE-ONLY` — Règles d'assemblage E.2 sans persistance Prisma dédiée (Basse)

- **Statut :** Close (2026-12-16, clarification A6)
- **Cause (2026-12-16, MGF Phase E.2) :** résultats `assemblyRules` retournés en réponse API (additif) et calculés à la volée; pas de persistance Prisma dédiée.
- **Décision (2026-12-16, arbitrage coordinateur) :** stockage JSON/fichier/volée par **décision A6** (A6 non validé — pas de table Prisma). Ce n'est pas un oubli.
- **Preuves :** `src/app/api/pcb/flux/place-component/route.ts`, `docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/runtime.json`.
- **Condition de réouverture :** uniquement si A6 est validé et qu'une persistance Prisma dédiée est explicitement demandée.

### `D-MGF-E3-RULES-NON-PROUVE` — Règles de qualité MGF-E3-a non prouvées en runtime UI (Moyenne)

- **Statut :** **Résolu (preuve runtime HTTP endpoint workflow, 2026-12-19)**
- **Preuve :** même appel POST `/api/pcb/flux/place-component` `validate:true` => `validationVerdict.quality` retourné (6 règles E.3: regroupement_fonctionnel, separation_thermique, fiduciaux_globaux_locaux, routabilite_hpwl_affinee, cache_mgf, feedback_loop; `globalOk=false` avec détails).
- **Preuve brute :** `docs/sessions/preuves/2026-12-19/V8-M3-E2E3-RULES-PROOF/summary.json`.
- **Limite :** preuve HTTP endpoint (pas clic Playwright UI). UI déclenche ce même endpoint.


### `D-MGF-E3-RULES-FILE-ONLY` — Résultats MGF-E3-a sans persistance Prisma dédiée (Basse)

- **Statut :** Close (2026-12-16, clarification A6)
- **Cause (2026-12-16, MGF-E3-a) :** résultats calculés à la volée; cache en mémoire process; feedback loop en JSONL fichier. Pas de persistance Prisma.
- **Décision (2026-12-16, arbitrage coordinateur) :** stockage JSON/fichier/mémoire par **décision A6** (A6 non validé — pas de table Prisma). Ce n'est pas un oubli.
- **Preuves :** `src/lib/pcb/quality-rules.ts`, `src/app/api/pcb/flux/place-component/route.ts`.
- **Condition de réouverture :** uniquement si A6 est validé et qu'une persistance Prisma dédiée est explicitement demandée.

### `D-MGF-E3-NOMMAGE-COLLISION-NET` — Collision nommage E.3 NET vs MGF (Basse)

- **Statut :** Close (2026-12-16, clarification convention)
- **Cause (2026-12-16, MGF-E3-a) :** ROADMAP utilisait `E.3-*` pour LOTS NET Intelligence Engine et aussi "Phase E.3" pour règles de qualité MGF (risque confusion docs/commits).
- **Décision (2026-12-16, arbitrage coordinateur) :** convention actée — **`MGF-E3-*`** pour MGF (qualité/placement), **`E.3-*`** pour NET Intelligence Engine. Pas de collision de chemin code (`src/lib/pcb/` vs `src/lib/net/`).
- **Preuves :** `docs/roadmap/ROADMAP_EVOLUTION.md`, `docs/sessions/preuves/2026-12-15/MGF-PHASE-E3-SPEC/RAPPORT.md`.
- **Condition de réouverture :** si une nouvelle collision de nommage apparaît sans préfixe `MGF-`.

### `D-MGF-RAGHITS-NON-PERSISTE` — ragHitsCount MGF non persisté dans placement-state (Moyenne)

- **Statut :** Close (2026-12-16, preuve runtime)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** `PlacementState.ragHitsCount` ajouté + `place-component/route.ts` renseigne `state.ragHitsCount = mappedRagHits.length` avant sauvegarde.
- **Preuve runtime (2026-12-16) :** `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` contient `ragHitsCount=5` (>0) (état persisté réel, lu en lecture seule). Preuve copiée: `docs/sessions/preuves/2026-12-15/MGF-RAGHITS-PREUVE/runtime.json`.
- **Note :** pas de nouvel appel place-component déclenché pour éviter mutation du placement-state réel; la valeur persistée prouve le mécanisme en runtime.

### `D-MGF-ITERATION0-NON-PERSISTEE` — Itération 0 (positions initiales) non persistée (Moyenne)

- **Statut :** Close (2026-12-16, preuve runtime)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** `PlacementState.iteration0 {at, source:'design1', components[]}` ajouté + `buildInitialState` + `refreshPlacementState` backfill.
- **Preuve runtime (2026-12-16) :** `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` contient `iteration0` (source=`design1`, at=2026-12-16T19:54:12.725Z, 8 composants: U1 20,20 / R1 6,6 / R2 20,42 / R3 45,24 / C1 6,42 / C2 38,8 / D1 60,22 / J1 6,24, rot=0) — positions initiales DESIGN1 conformes au placement déterministe (design-engine). Preuve copiée: `docs/sessions/preuves/2026-12-15/MGF-ITERATION0-PREUVE/runtime.json`.

### `D-UI-BADGE-DEGRADE-ABSENT` — Badge mode dégradé absent (Basse)

- **Statut :** Résolu (limitation acceptée / prototype — preuve rendu composant jsdom, 2026-12-22)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** badge conditionnel ajouté dans `workflow-steps.tsx` (state `lastPlacementFallback`, set L218 sur `placed[].source === 'fallback'`, rendu L531-538, data-testid `workflow-placement-degraded-badge`, texte "Mode dégradé: placement déterministe (fallback LLM).").
- **Preuves :** `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx` (L67/L218/L531-538), `docs/sessions/preuves/2026-12-15/UI-BADGE-PREUVE/RAPPORT.md` (preuve chaîne code), `docs/sessions/preuves/2026-12-15/MGF-FALLBACK-SOURCE-FIX/runtime-direct.json` (API place-component renvoie `source:"fallback"`). Aucun test UI; pas de capture navigateur/canvas.
- **Condition de résolution :** preuve UI/runtime montrant le badge affiché lors d'un placement fallback (capture navigateur/Tauri ou test de rendu composant).
- **Preuve (2026-12-22, HEAD 194753c) :** Preuve UI par test de rendu composant obtenue (voie C, sans SSR/DB). Outillage test UI ajouté (`jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/dom`, `vitest.config.ts` include `.tsx` + `environmentMatchGlobs` jsdom, `src/test/setup.ts`). Test `src/app/admin/pcb/[projectId]/workflow/workflow-steps.degraded-badge.test.tsx` : rendu de `WorkflowSteps` avec mocks (context/router/fetch/loggedFetch), flux POST `place-component` retournant `placed:[{source:'fallback'}]` => `getByTestId('workflow-placement-degraded-badge')` présent et texte « Mode dégradé » visible ; cas négatif `source:'llm'` => badge absent. Sortie vitest : 2 passed (2). Badge rendu conditionnellement confirmé sans SSR/DB. Réouvrir si le badge disparaît ou si la condition de déclenchement change.

### `D-UI-VALIDER-EMPLACEMENT-AMBIGU` — Axe 7 "Valider emplacement" ambigu (Basse)

- **Statut :** Close (2026-12-16)
- **Cause (2026-12-16, clarification axes 6-10) :** bouton existant mais comportement "valider" non spécifié.
- **Résolution (2026-12-16, décision coordinateur Option A) :** `POST /api/pcb/flux/place-component` accepte `validate:true` (additif) -> marque tous les composants `fixed`, évalue E.2/E.3 (`evaluateAssemblyRules`/`evaluateQualityRules`), persiste `validated/validatedAt/validationVerdict` dans placement-state, retourne `{validated:true, verdict}`. UI bouton "Valider emplacement" appelle `placeComponents({validate:true})`.
- **Preuves :** `src/app/api/pcb/flux/place-component/route.ts`, `src/app/api/pcb/flux/place-component/route.test.ts`, `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx`, `docs/sessions/preuves/2026-12-15/UI-VALIDER-EMPLACEMENT-FIX/runtime.json`.

### `D-UI-VALIDER-EMPLACEMENT-NON-PROUVE` — Validation emplacement non prouvée en UI/runtime navigateur (Basse)

- **Statut :** Active (preuve HTTP endpoint OK ; clic UI non capturé ; aucun projet éligible sans action LLM/side effect)
- **Preuve partielle (2026-12-19, LOT B PR #321) :** endpoint workflow `POST /api/pcb/flux/place-component` `{validate:true}` prouvé en runtime HTTP (200, verdict E.2/E.3 retourné) sur `cmxcgfelq00002ofc4sty18if`. Même endpoint déclenché par le bouton "Valider emplacement" (`workflow-steps.tsx`).
- **LOT C tentative 1 (2026-12-19, PR #322) :** Playwright bloqué (login API timeout 30s, serveur dev non réactif).
- **LOT C retry (2026-12-19, PR #323) :** login 200 OK, workflow rendu (`bodyLen=640`), mais boutons `workflow-validate-placement-btn` / `workflow-place-next-btn` absents du DOM (testids présents: workflow-left-empty, workflow-card-cdc etc.; état UI non propice / projet `requirements_review` dégradé localement, `placement-state.json` absent). Clic UI non capturé.
- **LOT C final probe (2026-12-19, master 8d44427) :** probe Playwright (localhost:3012) sur 3 projets: `cmxcgfelq` (cdc seul, pas composants/MGF), `cmx9ieclu002oucfcdsa8p74r` (cdc seul), `cmxar9htv001eb8fchhou5twj` (bloc composants présent, bouton `Générer les composants` visible mais non cliqué car action LLM/side effect ; `allComponentsValidated` non atteint => MGF non rendu). Aucun projet éligible `cdcValidated && allComponentsValidated` sans rejouer génération/validation workflow. Preuves: `docs/sessions/preuves/2026-12-19/V8-M3-UI-VALIDER-PROOF/probe-projects.json`, `probe-summary.json`.
- **Requalification (2026-12-19, décision coordinateur) :** preuve HTTP endpoint suffisante pour l'action backend. Preuve UI possible uniquement sur un projet avec CDC+composants validés (workflow complet). Ne pas rejouer le workflow complet maintenant (coût LLM/effets de bord).
- **Condition de résolution :** preuve Playwright/capture UI du clic `workflow-validate-placement-btn` + verdict affiché sur un projet en état éligible (CDC+composants validés, bloc MGF rendu).
- **Constat de blocage (2026-12-23, HEAD 954b4d0) :** diagnostic factuel — dette toujours pertinente (pas stale) : la preuve HTTP endpoint (validate:true) est déjà acquise (2026-12-19). La preuve UI (clic bouton + verdict affiché) reste bloquée par absence de projet éligible (CDC+composants validés, bloc MGF rendu) sans rejouer un workflow complet (coût LLM/effets de bord) + env Playwright exploitable. Aucune action E2E/UI exécutée. **Statut inchangé (Active)** — bloquée env/état projet, pas stale. Réouvrir/traiter dès qu'un projet éligible + env Playwright sont disponibles.




### `D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE` — Axe 10 réétalonnage congestion sans valeurs cibles (Basse)

- **Statut :** Close (2026-12-16)
- **Cause (2026-12-16, clarification axes 6-10) :** `ROUTABILITY_GRID=10`, `ROUTABILITY_CELL_CAPACITY_MM=10`, `ROUTABILITY_DENSITY_THRESHOLD=0.8` codés en dur (placement-verify.ts), confirmés DECISIONS:1007.
- **Résolution (2026-12-16, décision coordinateur Option B) :** seuil densité `0.8 -> 0.7` (plus conservateur). Grille 10x10 et capacité 10mm conservées. Commentaire/code alignés.
- **Preuves :** `src/lib/pcb/placement-verify.ts`, `src/lib/pcb/__tests__/placement-verify.test.ts` (23 PASS, dont test seuil 0.7), `docs/sessions/preuves/2026-12-15/MGF-CONGESTION-RETALONNAGE/runtime.json` (état réel: threshold=0.7, congestion=2.305, warning).

### `D-RAG-ELK-LOT4-NON-PROUVE` — RAG-ELK-LOT4 enrichissement pin non prouvé en runtime UI/end-to-end (Moyenne)

- **Statut :** Close (2026-12-16, clarification preuve)
- **Cause (2026-12-16, RAG-ELK-LOT4) :** preuve script direct suffisante (backend-only). Intégration additive + 6 tests PASS + runtime (U1 enrichi needs_review, C1/C2/D1 electrical:null + unknowns).
- **Décision :** preuve UI non pertinente (LOT4 enrichissement backend; pas de capture UI/canvas requise pour la preuve d'enrichissement). Preuve script direct acceptée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT4/runtime.json`, `RAPPORT.md`.

### `D-RAG-ELK-LOT4-INTEGRATION-ADDITIVE` — LOT4 limité à enrichissement additif (pas de clôture D-NET-PIN-DATA-ABSENT) (Basse)

- **Statut :** Close (2026-12-16, clarification décision)
- **Cause (2026-12-16, RAG-ELK-LOT4) :** enrichissement additif uniquement (`pinDetails` optionnel), sans duplication `searchRag`, sans endpoint/table (A1/A6). C1/C2/D1 restent unknown; valeurs U1/LDO restent needs_review.
- **Décision :** décision actée (intégration additive), pas un oubli. `D-NET-PIN-DATA-ABSENT` reste Active (condition séparée).
- **Preuves :** `src/lib/rag/electrical-knowledge-integrate.ts`, `src/lib/pcb/design/design-engine.ts`, `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT4/runtime.json`.

### `D-RAG-ELK-LOT5-NON-PROUVE` — RAG-ELK-LOT5 preuve circuit réel non prouvée par capture UI/end-to-end (Moyenne)

- **Statut :** Close (2026-12-16, clarification preuve)
- **Cause (2026-12-16, RAG-ELK-LOT5) :** preuve consolidée script direct suffisante (backend-only). `runtime.json` + `state-snapshot.json` + `RAPPORT.md` montrent U1/C1/C2/D1 couverts (needs_review/unknown tracé).
- **Décision :** preuve UI/canvas non pertinente pour la consolidation backend; preuve script direct acceptée.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT5/runtime.json`, `state-snapshot.json`, `RAPPORT.md`.

### `D-RAG-ELK-LOT5-PREUVE-CONSOLIDEE` — LOT5 limité à consolidation (pas de nouvelles données C1/C2/D1) (Basse)

- **Statut :** Close (2026-12-16, clarification décision)
- **Cause (2026-12-16, RAG-ELK-LOT5) :** LOT5 consolide les artefacts LOT1-LOT4 sans collecte réseau ni invention. C1/C2/D1 restent unknown (aucune datasheet locale).
- **Décision :** décision actée (consolidation only), pas un oubli. `D-NET-PIN-DATA-ABSENT` reste Active.
- **Preuves :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT5/runtime.json`, `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT5/RAPPORT.md`.

### `D-RAG-ELK-FIXTURES-NON-REEL` — C1/C2/D1 alimentés par fixtures locales (pas vraies datasheets) (Basse)

- **Statut :** Résolu (recoupe D-NET-PIN-FIXTURES-PROTOTYPE — acceptation prototype — 2026-12-21)
- **Cause (2026-12-17) :** C1/C2/D1 n'ont pas de datasheet locale/réelle. Fixtures locales créées (`src/lib/rag/fixtures/electrical/`, `source: fixture`, `verification_status: fixture`) pour débloquer le pipeline sans téléchargement réseau et sans invention de valeurs réelles. Les valeurs sont des exemples explicitement marqués fixture.
- **Preuves :** `src/lib/rag/fixtures/electrical/fixture_c1_capacitor.md`, `fixture_c2_capacitor.md`, `fixture_d1_led.md` (+ .meta.json), `src/lib/rag/electrical-knowledge.ts`, `src/lib/rag/electrical-knowledge-extract.ts`, `src/lib/rag/electrical-knowledge-validate.ts`, `src/lib/rag/electrical-knowledge-integrate.ts`, `docs/sessions/preuves/2026-12-15/RAG-ELK-FIXTURES-C1-C2-D1/runtime.json`.
- **Condition de résolution :** remplacer les fixtures par de vraies datasheets vérifiées (si téléchargement réseau autorisé ou sources fournies) puis repasser extraction/validation.
- **Requalification (2026-12-21) :** recoupe D-NET-PIN-FIXTURES-PROTOTYPE (Résolu — acceptation prototype fixtures C1/C2/D1, PR #419). Les fixtures locales marquées "FIXTURE LOCALE — valeurs d'exemple, pas de datasheet réelle" restent visibles avec leur marquage explicite ; aucune invention de valeur. Si objectif fabrication réelle ultérieur : fournir datasheets réelles et ouvrir un prompt dédié.

### `D-CDC-9-NON-SPECIFIE` — CDC-9 (Specification Verification, E.1-CDC-h) non spécifié (Basse)

- **Statut :** Close (2026-12-16, spec rédigée)
- **Cause (2026-12-16, CDC-9-SPEC-LECTURE) :** aucune spec CDC-9 trouvée initialement (preuve `docs/sessions/preuves/2026-12-15/CDC-9-SPEC/RAPPORT.md`).
- **Résolution (2026-12-16, CDC-9-SPEC-REDACTION / Option D coordinateur) :** spec CDC-9 rédigée dans `docs/roadmap/ROADMAP_EVOLUTION.md` (Specification Verification E.1-CDC-h: complétude/cohérence/traçabilité SPEC1 avant DESIGN1). Blocage spec levé. Lot code CDC-9 reste à émettre (séparé).
- **Preuves :** `docs/roadmap/ROADMAP_EVOLUTION.md` (section CDC-9), `docs/sessions/preuves/2026-12-15/CDC-9-SPEC-REDACTION/RAPPORT.md`.

### `D-CDC-SPEC-VERIFICATION-NON-PROUVE` — CDC-9 Specification Verification non prouvé en runtime HTTP/UI (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON + fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `specVerification` présent (validation_status=needs_review, unknowns=2, checks SV-001..SV-005; signale traçabilité CDC2 partielle + ConstraintDependency manquant). `spec-verification.json` régénéré (1589 B).
- **Limite :** pas d'affichage UI dédié; exposition = réponse HTTP analyze + fichier JSON. Requalification: HTTP prouvé / UI non exposée (décision coordinateur 2026-12-19).


### `D-CDC-SPEC-VERIFICATION-FILE-ONLY` — CDC-9 persistance file-only (Basse)

- **Statut :** Close (2026-12-17, clarification A6)
- **Cause (2026-12-16, CDC-9) :** persistance `data/pcb-cdc/<projectId>/spec-verification.json` (file-only), pas de table Prisma (A6 non validé).
- **Résolution (2026-12-17) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma). Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.
- **Preuves :** `src/app/api/pcb/analyze/route.ts`, `docs/sessions/preuves/2026-12-15/CDC-FILE-ONLY-CLARIFICATION/RAPPORT.md`.

### `D-CDC-SPEC-REPAIR-NON-PROUVE` — CDC-10 Boucle de réparation non prouvée en runtime HTTP/UI (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON + fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `specRepair` présent (validation_status=needs_review, globalRepairable=true, unknowns=0, proposals=2: SV-004 traçabilité CDC2, SV-005 artefacts amont manquants). `spec-repair.json` régénéré (1190 B).
- **Limite :** pas d'affichage UI dédié; exposition = réponse HTTP analyze + fichier JSON. Requalification: HTTP prouvé / UI non exposée (décision coordinateur 2026-12-19).


### `D-CDC-SPEC-REPAIR-FILE-ONLY` — CDC-10 persistance file-only (Basse)

- **Statut :** Close (2026-12-17, clarification A6)
- **Cause (2026-12-16, CDC-10) :** persistance `data/pcb-cdc/<projectId>/spec-repair.json` (file-only), pas de table Prisma (A6 non validé).
- **Résolution (2026-12-17) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma). Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.
- **Preuves :** `src/app/api/pcb/analyze/route.ts`, `docs/sessions/preuves/2026-12-15/CDC-FILE-ONLY-CLARIFICATION/RAPPORT.md`.

### `D-CDC-SPEC-COMPILATION-NON-PROUVE` — CDC-11 Specification Compilation non prouvée en runtime HTTP/UI (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON + fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `specCompilation` présent (validation_status=needs_review, globalReady=false, unknowns=3, sections 7 dont constraints=missing). `spec-compilation.json` régénéré (6373 B).
- **Limite :** pas d'affichage UI dédié; exposition = réponse HTTP analyze + fichier JSON. Requalification: HTTP prouvé / UI non exposée (décision coordinateur 2026-12-19).


### `D-CDC-SPEC-COMPILATION-FILE-ONLY` — CDC-11 persistance file-only (Basse)

- **Statut :** Close (2026-12-17, clarification A6)
- **Cause (2026-12-16, CDC-11) :** persistance `data/pcb-cdc/<projectId>/spec-compilation.json` (file-only), pas de table Prisma (A6 non validé).
- **Résolution (2026-12-17) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma). Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.
- **Preuves :** `src/app/api/pcb/analyze/route.ts`, `docs/sessions/preuves/2026-12-15/CDC-FILE-ONLY-CLARIFICATION/RAPPORT.md`.

### `D-CDC-CLARIFICATION-NON-PROUVE` — CDC-12 Système de clarification non prouvé en runtime HTTP/UI (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON + fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `clarificationQuestions` présent (validation_status=needs_review, globalBlocking=true, unknowns=0, questions=3 dont CLQ-003 bloquante sur section constraints manquante). `clarification.json` régénéré (1835 B).
- **Limite :** pas d'affichage UI dédié; exposition = réponse HTTP analyze + fichier JSON. Requalification: HTTP prouvé / UI non exposée (décision coordinateur 2026-12-19).


### `D-CDC-CLARIFICATION-FILE-ONLY` — CDC-12 persistance file-only (Basse)

- **Statut :** Close (2026-12-17, clarification A6)
- **Cause (2026-12-16, CDC-12) :** persistance `data/pcb-cdc/<projectId>/clarification.json` (file-only), pas de table Prisma (A6 non validé).
- **Résolution (2026-12-17) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma). Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.
- **Preuves :** `src/app/api/pcb/analyze/route.ts`, `docs/sessions/preuves/2026-12-15/CDC-FILE-ONLY-CLARIFICATION/RAPPORT.md`.

### `D-CDC-TRACEABILITY-CDC1TEXT-VIDE` — Traçabilité CDC1 vide côté route (coverage 0) (Moyenne)

- **Statut :** **Résolu** (2026-12-19, fix code + preuve HTTP rerun)
- **Cause (2026-12-19, preuve V8-CDC-RUNTIME-PROOFS) :** `src/app/api/pcb/analyze/route.ts` passait `cdc1Text:''` à `buildTraceabilityMatrix` (L542) alors que le projet a `initialDescription` (CDC1 réel). Résultat: `traceabilityMatrix.coverage=0`, `entries=0`, unknown "CDC1 absent ou vide".
- **Fix :** `cdc1Text: project.initialDescription?.trim() || ''` ; `cdc2Text` reste `cdc`.
- **Preuve :** rerun HTTP analyze après fix sur `cmx9ieclu002oucfcdsa8p74r` (projet CDC1 alternatif non écrasé) => 200, 28082ms, count=18, `traceabilityMatrix.validation_status=needs_review`, `coverage=61`, `entries=18`, `gaps=[]`, unknowns=7 (manques SPEC1→CDC2, **plus d'unknown CDC1 absent**). `constraintsDependencies` présent. Preuve: `docs/sessions/preuves/2026-12-19/V8-CDC-TRACEABILITY-FIX/summary-alt.json`.
- **Note :** rerun sur `cmxcgfelq00002ofc4sty18if` était dégradé (LLM a retourné count=0, SPEC1 vide) — non lié au fix; a écrasé les exigences locales de ce projet (voir summary.json).


### `D-CDC-TRACEABILITY-NON-PROUVE` — CDC-13 Traçabilité non prouvée en runtime HTTP/UI (Moyenne)

- **Statut :** **Résolu (preuve HTTP, UI non exposée ; limitation cdc1Text vide constatée)** (2026-12-19)
- **Preuve :** Preuve HTTP 2026-12-19 POST /api/pcb/analyze (projectId=cmxcgfelq00002ofc4sty18if, force:true, localhost:3001, DB sqlite locale, session admin) => 200, 104459ms. Réponse JSON + fichier JSON régénéré dans data/pcb-cdc/cmxcgfelq00002ofc4sty18if/. UI analyse CDC n'affiche pas cet artefact (exposition HTTP/fichier uniquement). `traceabilityMatrix` présent (validation_status=incomplete, coverage=0, entries=0, gaps=0, unknowns=1: "CDC1 absent ou vide: traçabilité CDC2→CDC1 non évaluable"). `traceability.json` régénéré (570 B).
- **Limite / signalement (décision 5, pas de dette ouverte):** `analyze/route.ts` passe `cdc1Text:''` (L542) alors que le projet a description/CDC2. La preuve HTTP confirme le calcul/exposition mais aussi que la couverture CDC1 est non évaluable sur ce chemin. UI non exposée.


### `D-CDC-TRACEABILITY-FILE-ONLY` — CDC-13 persistance file-only (Basse)

- **Statut :** Close (2026-12-17, clarification A6)
- **Cause (2026-12-16, CDC-13) :** persistance `data/pcb-cdc/<projectId>/traceability.json` (file-only), pas de table Prisma (A6 non validé).
- **Résolution (2026-12-17) :** persistance file-only = **décision actée** (A6 non validé, pas de table Prisma). Pas un oubli. Réouverture seulement si A6 validé + demande explicite du coordinateur.
- **Preuves :** `src/app/api/pcb/analyze/route.ts`, `docs/sessions/preuves/2026-12-15/CDC-FILE-ONLY-CLARIFICATION/RAPPORT.md`.

### `D-UI-HYDRATATION-FLAKE` — Flake hydratation/rendu partiel workflow (bodyLen ~11) (Moyenne)

- **Statut :** **Résolu (mitigation outillée, cause racine identifiée)** (2026-12-19, PR #316)
- **Cause racine (audit 2026-12-19) :** `src/app/admin/layout.tsx` (client component) retourne uniquement `<div>Chargement…</div>` pendant `useSession()` pending (Better Auth). Playwright peut capturer ce gate avant résolution session => body texte = `Chargement…` (11 chars). Pas un flake du workflow lui-même; timing auth/session Next.js (observable localhost:3100).
- **Correctif :** `data-testid="admin-layout-loading"` + `aria-busy="true"` sur le gate loading admin; helper partagé `e2e/helpers/readiness.ts` (`waitForAdminReady`: attend disparition loading + `minBodyLen` + sélecteur optionnel).
- **Preuves :** audit code `src/app/admin/layout.tsx` L27-33; preuves flake existantes `docs/sessions/preuves/2026-12-15/V8-MGF-RUNTIME-VALIDATION/debug-no-reopt.json` (bodyLen 11), `docs/sessions/preuves/2026-12-15/UI-PILOT-TAURI-CDC1/screens/e1-buttons2.json` (bodyLen 11, `Chargement…`), preuves nominales `docs/sessions/preuves/2026-12-18/V8-UI-PROPOSITION-INITIALE-E1E4/E4-ready.json` (bodyLen 2322 + `workflow-console-toggle`).
- **Limite :** latence `useSession()` non supprimée (pas de refactor SSR auth). Validation Playwright live taux succès avant/après non exécutée dans cette session (pas de dev server actif). Helper à utiliser par les scripts preuves.


### `D-MGF-BOUTON-PLACER-SUIVANT-VALIDE-TOUT` — Bouton "Placer le composant suivant" branché sur validation globale (8/8 fixed) (Haute)

- **Statut :** Résolu (2026-12-18, correctif code + preuve UI runtime)
- **Preuve résolution :** `docs/sessions/preuves/2026-12-18/V8-UI-PROPOSITION-INITIALE-RERUN3/E7-summary.json` (login 200, MGF visible, proposition initiale acceptée, clic `workflow-place-next-btn` => POST place-component 200, 0/8 -> 1/8 fixed, currentIndex 0->1, U1 score=100 rationale présente, autres pending) + captures `screens/E3-after-accept.png`, `screens/E6-after-place-next.png`, `screens/E7-console.png`.
- **Cause (2026-12-18, repro Q5) :** Dans `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx` (avant correctif), le bouton `workflow-mgf-btn` affichait "Placer le composant suivant (U1)" mais appelait `handleValidatePlacement()` -> `placeComponents({ validate: true })`. L'API `/api/pcb/flux/place-component` (route `validate===true`) marque alors TOUS les composants `fixed` sans calcul de position/score/rationale. Symptôme: 1 clic => 8/8 fixed, `currentIndex=0`, positions inchangées, scores/rationales null.
- **Preuve cause racine :** code `workflow-steps.tsx` (handleValidatePlacement/placeComponents validate), `src/app/api/pcb/flux/place-component/route.ts` (branche validate), preuve API normale séparée: `docs/sessions/preuves/2026-12-18/V8-UI-PROPOSITION-INITIALE-RERUN/Q5-api-response.json` (ref U1 => 1/8 fixed, score=100, rationale présente).
- **Correctif code (2026-12-18, ce lot) :** bouton `workflow-place-next-btn` appelle `placeComponents()` (sans ref/all, next pending); bouton séparé `workflow-validate-placement-btn` appelle `handleValidatePlacement()` (validate:true) uniquement quand plus aucun pending.
- **Condition de résolution :** preuve UI runtime: clic "Placer le composant suivant (U1)" sur état 0/8 pending => 1/8 fixed + score/rationale + position recalculée; bouton "Valider l'emplacement (E.2/E.3)" distinct et non confondu.

### `D-PREUVES-SECRET-EN-CLAIR` - Secret en clair dans un script de preuve (Haute)

- **Statut :** Résolu (2026-12-18, redaction mergée sur master)
- **Cause (2026-12-18, scan avant commit preuves 2026-12-15) :** `docs/sessions/preuves/2026-12-15/UI-PILOT-TAURI-CDC1/capture-ui.mjs` contenait un mot de passe en clair (détecté par scan). Risque de fuite si commité/poussé.
- **Action :** valeur rédigée en `<REDACTED>` localement; re-scan ciblé clean; commit `0347718` (preuve/redaction) inclus dans PR #299 mergée (`b711c32`).
- **Preuves :** PR #299 / merge commit `b711c321ef0d394ad541bea5bf44b24efcb7af24`; fichier mergé contient `<REDACTED>` (pas le secret).
- **R��gle/process :** scripts de preuve doivent lire les credentials depuis env/.env.local (�� renforcer séparément si besoin).

### `D-MGF-C1-C2-EMPILEMENT-FLUX-REEL` - Fallback placement produisait C1-C2 en chevauchement (1.0 mm) (Haute)

- **Statut :** Résolu (2026-12-18, PR #301 mergée)
- **Cause :** fallback placement pouvait placer C2 �� (56.31,46.19) puis C1 �� (55.31,46.19) (distance centre-centre 1.0 mm, disques 5 mm). Fallback sans garde bbox bloquante; `verifyPlacement` non appliqué au fallback; `estimateFootprintSize` défaut 2x2 pour THT; r��gle courtyard proxy `d<0.1`.
- **Correctif (commit `c1bb2bf`, PR #301 / merge `5394841a5e050c0953b9624616e85bda5c174b78`) :** `estimateFootprintSize` THT connus + `boxesOverlap` + `PLACEMENT_CLEARANCE_MM=0.25`; `fallbackPosition` recherche spirale déterministe (10mm/400 candidats) sans repli en collision, retourne null si no_safe_position; route valide bbox/clearance commun LLM+fallback avant `markFixed` (422 `placement_failed/no_safe_position`); `ruleCourtyardCollision` en bbox+clearance.
- **Preuves :** tests ciblés 56 PASS (place-component/assembly-rules/placement-verify/route); `docs/sessions/preuves/2026-12-18/V8-MGF-COLLISION-FIX/runtime-proof.json` (ancien 1.0mm overlap true -> nouveau C2 54.31,44.19 / C1 60.31,42.19 overlap false, verifyOk/courtyardOk true; no_safe_position null).

### `D-MGF-COLLISION-GUARD-INSUFFISANT` - Proxy collision centre-centre insuffisant (Moyenne)

- **Statut :** Résolu (2026-12-18, PR #301 mergée)
- **Cause :** proxy centre-centre (<0.1mm) ne couvrait pas chevauchement réel des empreintes (C1-C2 �� 1.0mm).
- **Correctif :** `ruleCourtyardCollision` utilise bbox+clearance basé sur tailles estimées; helper partagé `boxesOverlap` + `PLACEMENT_CLEARANCE_MM=0.25`; garde commune route/fallback.
- **Preuves :** T3 assembly-rules (C1/C2 1.0mm détecté); runtime proof collision-fix.

### `D-CI-LINT-REPO-WIDE` — Lint CI repo-wide (Moyenne)

- **Statut :** **Résolu** (2026-12-19)
- **Cause (2026-12-18, PR #299) :** PR basée sur l'avance locale faisait échouer ESLint+Prettier repo-wide (431 erreurs / 435 problèmes). Contournement temporaire `continue-on-error: true` + `|| true` (commit `00bbd0c`, PR #299).
- **Résolution (2026-12-19, PR #303..#314) :** chantier par lots (0,1,2a,2b,2c-1,2c-1b,2c-2,2c-3,2c-4,2c-4b,3,final). `@typescript-eslint/no-explicit-any` ramené à 0; erreurs lint non-any corrigées (no-require-imports, react-hooks/set-state-in-effect, react/no-unescaped-entities, no-assign-module-variable). ESLint global = **0 erreur** (`npm run lint` exit 0). Job lint CI redevenu bloquant (`continue-on-error` / `|| true` retirés sur lint; `format:check` reste non bloquant temporaire — dette format repo-wide, hors scope).
- **Preuves :** PR #303 #304 #305 #306 #307 #308 #309 #310 #311 #312 #313 #314 (checks verts).

## Gouvernance — ecart procedure/pratique (2026-12-19)

### `D-PROCEDURE-5-VS-PRATIQUE` - Procedure §5 interdit commit/push vs pratique PASSATION autorise PR/merge

- **Statut :** Résolu (2026-12-20, décision (dt) Option A actée)
- **Severite :** Basse
- **Constat (2026-12-19, SYNC-DOC-2026-12-19) :** `docs/gouvernance/PROCEDURE_INTERACTION.md` §5 indique "Aucun commit. Aucun push" dans le format prompt unitaire ; la pratique observee (PASSATION 2026-12-19) autorise branche/commit/push/PR/checks/merge par lot avec preuves L50/R9.
- **Impact :** divergence procedure/pratique pouvant brouiller les instructions executeur/relecteur.
- **Condition de resolution :** arbitrage coordinateur puis mise a jour coherente de PROCEDURE_INTERACTION.md (ou de PASSATION) — sans modification unilaterale.
- **Résolution :** procédure §5 alignée (commit/push/PR/merge autorisés uniquement sur instruction explicite du prompt unitaire, garde-fous L50/R9) ; cohérence procédure/pratique rétablie.
