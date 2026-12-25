# PROMPT DE REPRISE — PartIVA

**Type :** Point d'entrée de reprise (auto-suffisant)
**Version :** 8.68
**Date :** 2026-12-25
**Commit HEAD :** `395d217` (Merge pull request #536 from ahmedyoussef-b/refactor/e2e-workflow-smoke-fix)
**Branche :** master
**Version en cours :** V7 close, V8 close, V8-D-14 close (Desktop Tauri), P6.3 → P10 closes, **Fast-Track P7 close** (Phases A-E, V1-V44), **post-Fast-Track commité** (SYNC-3), **fix chemin plateau KiCad (PR #143)**, **fix normalizeBoardPath platform-aware (PR #146)**, **bundle du plateau KiCad réel dans le build (PR #148)**, **clôture documentaire SYNC-1 → SYNC-4**, **instrumentation logs LLM (2.1)** + **validation runtime coupe-circuit 200k (2.2)** + **cartographie 4 chantiers + règles d'or + roadmap d'évolution** + **architecture Module 1 à 3 niveaux (Règles, Intelligent, Créatif) et 4 types de points** + **architecture RAG locale (BDD vectorielle locale, arborescence sémantique, 10 sources web, 3 sources prioritaires)** + **boucle de validation du Module 1 (Passe 1 → Édition → Passe 2 → Verdict VERT/ROUGE) et rédaction de CDC2** + **8 innovations pour la coordination Modules 1-2 (Contexte Partagé, Cache de Calcul, Négociation, Versionnage, RAG Partagé, Feedback Loop, Tableau de Bord, Mode Simulation)** + **pont d'approvisionnement (data pipeline, 5 couches, 5 scripts, 17 sources web, tables BDD, arborescence physique)** + **boucle de validation du Module 3 (Conception) : DESIGN1 éditable, verdict VERT/ROUGE, DesignValidation/DesignSelection** + **outils open source pour le Module 3 (Traceforge, kicad-tools, pyplacer, circuit-weaver)**.
**Derniere etape close :** Session 2026-12-25 - E2E-WORKFLOW-SMOKE-FIX : workflow-smoke.spec.ts aligné sur gates réels (cdcValidated/componentsCount) + dette D-E2E-WORKFLOW-SMOKE-2-FAILED résolue (PR #536, rerun 10/10 vert, merge 395d217).
**Prochaine etape :** options v8.62 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

## ⚠️ ORDRE STRICT POUR L'EXÉCUTANT — À EXÉCUTER DANS CET ORDRE, SANS EXCEPTION

**Avant TOUTE action, lire les fichiers de procédure dans cet ordre :**

1. **`docs/gouvernance/PROCEDURE_INTERACTION.md`** — source unique des règles (R1-R10, L45-L60, formats prompt/accusé).
2. **`docs/gouvernance/PROCEDURE_IA_INTERNE.md`** — rôle exécution, responsabilités.
3. **`docs/gouvernance/PROCEDURE_COORDINATEUR.md`** — rôle coordinateur.
4. **`docs/gouvernance/CHARTE.md`** — principes généraux.

**Si un fichier est inaccessible : s'arrêter et demander au coordinateur.**

**Message READY obligatoire** : `READY — PROCEDURE_INTERACTION.md + PROCEDURE_IA_INTERNE.md + PROCEDURE_COORDINATEUR.md + CHARTE.md lus — prêt.`

**Mode d'exécution R2** (acté 2026-11-11) : pas d'IA interne séparée — coordinateur-exécutant + IA externe. Le coordinateur exécute, l'IA externe valide. Le wrapper `bash` Kilo invoque PowerShell : autorisé.

---

## 0. Action immédiate

1. Lire ce document.
2. Lire les 4 fichiers de procédure.
3. Vérifier `git log --oneline -3` (HEAD).
4. Émettre le prompt de la prochaine étape (§4).

> **CLAUSE DE CLÔTURE** — cette régénération v8.34 est déclenchée par la clôture du module `kicad-tools` M3 sur le code (2026-12-12). Elle ne déclenche AUCUNE autre étape. Session vérifiée : `git status --short` vide, HEAD unique `2a1cc54`, 3 stashes tracés (R8 levé).

---

## 1. Rôle de l'IA externe (résumé)

Voir `PROCEDURE_INTERACTION.md` §2.1. Analyser, planifier, proposer, exiger preuves brutes (L50/R9), émettre prompts unitaires (contenu exact, §5), valider accusés. Ne pas exécuter, ne pas modifier.

---

## 2. État actuel

| Élément | Valeur |
| --- | --- |
| **Projet** | PartIVA |
| **Version** | V7 close — V8 close (V8-B-6 intégralement clôturée) — V8-C-2a close — V8-D-4 close (dette requalifiée « résolution partielle ») — V8-D-5 / TÂCHE 1/2/3 closes — V8-D-7 PCB Design Studio close (a→g) — V8-D-8 → V8-D-13-b tracés (`DECISIONS.md` §14) — P5 (cartographie) close — **V8-D-14 close** — **P6.3 → P10 closes (2026-11-19)** — **Fast-Track P7 close (Phases A-E, V1-V44)** — **post-Fast-Track commité (SYNC-3)** — **fix chemin plateau KiCad (PR #143)** — **fix normalizeBoardPath platform-aware (PR #146)** — **bundle du plateau KiCad réel dans le build (PR #148)** — **clôture documentaire SYNC-1 → SYNC-4** |
| **HEAD** | `8e32187` (fix(pcb): empilement reoptimise - repli local, cascade dependants, arrondi 2 decimales) |
| **Dernière étape close** | **Correctif empilement / ré-optimisation** (`8e32187`) — chaîne MGF A → B → C → axe 2 → D → fix canvas → Phase E roadmap → E.1 → fix UI compteur → fix empilement complète et validée (82 tests verts) |
| **Prochaine étape** | validation runtime UI du correctif, puis Phase E.2 (règles d'assemblage), E.3 (qualité), axes 6-10 |
| **Commit HEAD** | `395d217` (dernier commit) |
### Dettes haute / moyenne / basse actives

> ⚠️ **Tableau historique obsolète (v8.9/v8.34)** — n'est plus la source de vérité. Plusieurs dettes listées ici sont résolues, soldées ou inexistantes dans `DETTES.md`. La source unique est `docs/etat/DETTES.md`. Le tableau ci-dessous est conservé pour traçabilité uniquement.

| ID | Sévérité | Objet |
| --- | --- | --- |
| `D-E24-E2E-TIMEOUT-SOURCES` | Haute | Timeout E2E sources |
| `D-PROCEDURE-3-ACTEURS-INAPPLICABLE` | Haute | Procédure 3 acteurs → 2 acteurs (R2) |
| `D-V8-B-1-C-FORM-ACTION-INLINE` | Haute | Formulaire `[id]/page.tsx` V8-B-1-c utilisait `action={inline}` rejeté par Next.js. Corrigé en V8-B-1-d (edit-form.tsx, PR #48). |
| `D-E2E-BUTTON-RENAMED` | Haute | `workspace.spec.ts` et `groq.spec.ts` ciblent `/Analyser/i` alors que le bouton réel est `Reconstruire CAO` (`IngestZone.tsx:338-344`). Specs pré-existamment cassées. |
| `D-ADMIN-TEST-COVERAGE` | Moyenne | Tests E2E admin — partiellement couverte (part-templates, PR #48). |
| `D-V14-ADMIN-DOWNLOAD-AUTH-BLOCKED` | Moyenne | Route admin download bloquée par auth |
| `D-TRACEPARTS-CREDENTIALS` | Moyenne | Credentials réels |
| `D-MIGRATION-CHECKSUM-MANUAL` | Moyenne | Doc (non bloquant) |
| `D-V8-B-0-JSON-FIELDS` | Moyenne | `dimensions`/`cadParams`/`analysisData` exclus de V8-B-0 (D2b) |
| `D-V8-D-4-COMPARE-VISUAL-VALIDATION` | Moyenne | Validation visuelle mode Comparer — **activation disponible** : chaîne OCCT/Three.js câblée (`PcbProject.cadFileUrl` → `page.tsx` → `VisualComparisonOverlay` → `LayerMesh` → `<Canvas>`), repli SVG conservé (PR #139 `e291ae5`). **Statut : preuve à fournir** (rendu réel non capturé ; aucune URL renseignée en base ; aucun E2E WebGL exécuté). Réf. `docs/roadmap/P10_STATUS.md`. |
| `D-PCB-CATALOG-SYNC` | Moyenne | Injection web → local unidirectionnelle |
| `D-PCB-KICAD-IPC-GUI-DEPENDENCY` | Moyenne | L'IPC KiCad nécessite une instance GUI ouverte |
| `D-PCB-KICAD-VERSION-DEPENDENCY` | Moyenne | `kicad-cli` requis sur le poste Tauri |
| `D-SESSIONS-P1-P6-NON-INDEXEES` | Moyenne | Sessions P1→P6 (incl. V8-D-14) non indexées dans `docs/sessions/INDEX.md` |
| `D-PREUVES-NON-PERSISTEES` | Moyenne | Captures et logs runtime (`partiva-desktop.log`) dans `%TEMP%`, non persistés |
| `D-LLM-MODELES-OBSOLETES` | Moyenne | Modèles LLM configurés obsolètes/inaccessibles (groq 404, gemini 404, providers 401/402) - fallback masque les erreurs (statut réel 2026-12-21 : Partiellement résolu PR #443 — voir DETTES.md) |
| `D-V8-B-1-C-NOUVEAU-DOUBLON` | Basse | Route `/admin/part-templates/nouveau` conservée en parallèle de `/new`. |
| `D-V8-B-1-D-SPEC-EMPLACEMENT` | Basse | Spec E2E placée dans `e2e/admin/`. Décision (p) actée. |
| `D-PROCEDURE-WRAPPER-KILO` | Basse | `bash` Kilo = wrapper PowerShell, autorisé |
| `D-V8-B-0-FIX-1-HORS-PERIMETRE` | Basse | `test-files.txt` supprimé hors périmètre (tracé) |
| `D-ESLINT-IGNORE-DEPRECATED` | Basse | `.eslintignore` déprécié |
| `D-GIT-STASH-RESIDUELS` | Basse | Travail E9-R3.a en attente (2 stashes). Stashes conservés. |
| `D-PROCEDURE-DECOUPAGE-SOUS-ETAPES` | Basse | Découpage strict des prompts (Mode R2). |
| `D-WORKSPACE-LAYOUT-CSS` | Basse | Layout CSS (flex w-1/4/w-2/4/w-1/4). |
| `D-V8-D-5-ASSISTANT-LLM-REAL` | Basse | Assistant IA en mode squelette — appel LLM réel reporté. |
| `D-CHAT-TESTABILITY` | Basse | Textarea chat non pilotable par `fill`/`pressSequentially`. |
| `D-V8-D-5-USE-AI-CHAT-UNIFY` | Basse | Double implémentation chat (`handleSend` fetch direct vs `useAiChat`). |
| `D-AI-MOCK-NON-CABLÉ` | Basse | Drapeau `AI_MOCK` non câblé en E2E ni en `.env.example`. (statut réel 2026-12-21 : Résolu PR #442 — voir DETTES.md) |
| `D-PCB-AUTOROUTER-ABSENT` | Basse | Pas d'autorouteur IPC natif ; Freerouting externe |
| `D-RAG-M1-M2-NON-BRANCHE` | Moyenne | `searchRag` absent de `analyze/route.ts` et `requirements/compile/route.ts` (actif en DESIGN1/M3, fab M4, sourcing) |
| `D-LLM-NETLIST-VALIDATION-NON-PROUVEE` | Moyenne | `validateLlmNetlist` (`design-engine.ts` L.221-232) sans test cité |
| `D-RAG-DOUBLON-TITRE` | Basse | Deux documents « IPC Standards for PCB Design (IPC-2221) » (`mxcd1qhs` ancien + `mxkpkjq9` nouveau) — `findDuplicateByHash` non joué |
| `D-RAG-UI-KEY-DUPLICATE` | Basse | Clé React dupliquée `6_smoke_tests` dans le résultat pipeline (console navigateur) |
| `D-KCT-PLACEMENT-NON-E2E-LOCAL` | Basse | E2E placement `kct` skip si `kct` absent (non couvert en CI) |
| `D-KCT-CHECK-NON-E2E-LOCAL` | Basse | E2E `check-kct` absent (Postgres test indisponible) |
| `D-KCT-DRC-DOUBLE-ENGINE` | Basse | `kct check` consultatif vs DRC `kicad-cli` référent — concordance non étudiée (D1) |

*Note v8.9 (2026-11-19) : `D-CLOUDINARY-KEY-LOGGED` **retirée** (résolue — PR #133, suppression du `console.log` dans `src/lib/cloudinary.ts`). `D-NEXT-IMAGES-DOMAINS-DEPRECATED` **retirée** (résolue — PR #133, retrait de `images.domains`, `remotePatterns` conservé). `D-V8-D-4-COMPARE-VISUAL-VALIDATION` maintenue — plan de résolution référencé vers `docs/roadmap/P7_ROADMAP.md` §4.*

*Note v8.13 (2026-11-22) : le tableau ci-dessus n'est pas re-généré. Les dettes Fast-Track P7 (17 actives + 4 soldées) sont dans `DETTES.md` §« Dettes Fast-Track P7 ». Les deux dettes critiques (`D-FT-P7-PRISMA-DRIFT`, `D-FT-P7-HEAD-DIVERGENCE`) sont **soldées**. Les 3 dettes constatées en SYNC-3 (`D-FT-P7-CURRENCY-HARDCODED`, `D-FT-P7-CANVAS-ORIGIN-HARDCODED`, `D-FT-P7-SOURCING-AUTOLOAD-COST`) sont actives.*

*Note v8.15 (2026-11-22) : PR #146 (fix `normalizeBoardPath` platform-aware — win32 conserve le chemin drive, POSIX convertit `C:/x` → `/c/x`) mergée sur `master` (commit `02f4661`). Vérifications : typecheck OK, 344 tests / 40 fichiers OK, prettier OK, lint OK, 3 checks CI verts (PR #146).*

*Note v8.16 (2026-11-22) : PR #148 (bundle du plateau KiCad réel `carte-test.kicad_pcb` dans `src/lib/pcb/boards/`, `outputFileTracingIncludes` pour le bundle Vercel, documentation de `PARTIVA_KICAD_BOARD`) mergée sur `master` (commit `e3085a9`). Variable `PARTIVA_KICAD_BOARD=src/lib/pcb/boards/carte-test.kicad_pcb` posée sur Vercel Production et Preview. Vérifications : typecheck OK, 344 tests / 40 fichiers OK, prettier OK, lint OK, `git diff --check` OK, 4 checks CI verts (PR #148). Vérification fonctionnelle post-déploiement (production `part-5mrqer9sc`) : le message `Fichier KiCad introuvable : /c/Users/pc/...` a disparu, remplacé par `Python KiCad introuvable (PARTIVA_KICAD_PYTHON ou installation KiCad)` — la lecture du plateau est confirmée. **Décision C.4** : le placement bout-en-bout KiCad est réservé au mode hybride Tauri desktop/web ; la production web (plateau chargé et prêt) est suffisante à ce stade.*

### Décisions clés

| ID | Valeur |
| --- | --- |
| (a) | `CadFile.projectId` nullable + `requestId` nullable (XOR) |
| (b) | Preview STEP/IGES via `occt-import-js`, STL/OBJ via `three-stdlib` |
| (c) | Route dédiée `/api/upload/cad` |
| (d) | Orchestrateur = bouton + redirect + flag `?sequential=1` |
| (e) | Régénérer `migration.sql` avec `ON UPDATE CASCADE` |
| (f) | `PartTemplate` + `Solution` séparés |
| (g) | Backend-only (pas d'UI en V7-F/G) |
| (i) | Reconstruction backend-only (`reconstructFromCad`) |
| (j) | Zéro photogrammétrie (reportée V8) |
| (k) | `Solution.confidence = 85` par défaut |
| (l) | V7-H = doc minimale (5 fichiers) |
| (m) | Pas de tag (V7 est un incrément) |
| (o) | V8-P0 = 4 étapes (option C) |
| (p) | Specs E2E admin → emplacement `e2e/admin/` |
| (q) | PROPOSITION (non actée) : 3 checks R3 nécessaires mais non suffisants pour UI interactives |
| (r) | Schémas Zod Reverse Engineering : utiliser `z.string().cuid()` |
| (s) | Accessibilité label : tout `<Label>` doit avoir `htmlFor` et l'`<Input>` associé un `id` |
| (t) | Tests d'intégration réels hors CI : script `npm run test:sources` |
| (u) | Réforme gouvernance 3 acteurs (IA externe, coordinateur, IA interne) |
| (v) | Logs structurés `[RE:...]` dans le flux Reverse Engineering (V8-B-6-e) |
| (w) | Logs complets sur tous les boutons du flux RE (18 logs) — V8-B-6-f |
| (x) | Upload CAO robuste (AbortController 30s) — V8-B-6-g |
| (y) | Éditeur 3D CadEditor (TransformControls) — V8-B-6-h |
| (z) | Pipeline STEP/IGES via libcascade — V8-C-2a |
| (aa) | Layout Workspace : flex (w-1/4, w-2/4, w-1/4) |
| (ab) | Workspace : panneaux rétractables (toggle PanelLeft/PanelRight) |
| (ac) | Assistant IA (V8-D-5/T2) : mock `AI_MOCK` dev manuel, `page.route` E2E, setter natif React |
| (ad) | Automatisation E2E panneaux rétractables (V8-D-5/T3) |
| (ae) | PCB Core = source de vérité ; KiCad = représentation synchronisée |
| (af) | V1 = mode guidé ; mode automatique en V8-D-9 |
| (ag) | Bibliothèque curatée (50 composants) + prix ajustables admin |
| (ah) | Mode Tauri hybride (IPC + CLI) |
| (ai) | Approvisionnement intelligent (BOM → prix/stock/alternatives) |
| (aj) | Revue de conception automatisée (design review) |
| (ak) | Simulation first-pass (SI/PI/EMC/Thermique) |
| (al) | Autoroutage assisté (Freerouting) |
| (am) | Templates de circuits de référence |
| (an) | BDD locale = catalogue + prix ajustables, injection web → local unidirectionnelle |
| (ao) | Formulaire intelligent 7 blocs (questions conditionnelles, suggestions IA, détection incohérences) |
| (ap-1) | Écart L56 toléré pour un fix ciblé §8 — fond vérifié (pas de BOM, accents intacts via `ReadAllBytes` + `Select-String`). Réf. FIX-DOC-REPRISE 2026-11-17. |
| (ap-2) | Dépassement §8 assumé sur `ETAT_COURANT.md` (+48/−6) — tableau des 19 PR incompressible sans création de fichier non listé. Réf. FIX-DOC-REPRISE 2026-11-17. |
| (ap-3) | `D-V8-D-4-COMPARE-VISUAL-VALIDATION` maintenue OUVERTE, requalifiée « résolution partielle v2 » (PR #128 `621e1a4` + PR #131 `7b5a7eb` : rendu **SVG géométrique** 4 couches ; reste schématique, logs `[OCCT:compare]` absents en Desktop). Fermeture impossible sans preuve (charte §10). |
| (ap-4) | Leçon L61 — en Mode R2, si le prompt unitaire et le READY sont reçus dans le même tour, l'IA interne signale l'écart dans l'accusé et poursuit. L60 reste attribuée (pas de backtick dans guillemets doubles). |
| (aq) | Seuil du coupe-circuit journalier = **200 000 tokens/jour** (statu quo du code, `DEFAULT_DAILY_TOKEN_BUDGET`), doc v8.17 (100 k) corrigée. Preuve runtime : `[LLM:budget] Fournisseur épuisé { provider: 'groq', used: 202757, budget: 200000 }`. |
| (cf) | Techno index RAG = **fichiers JSON + embedding local-hash** (`vector.ts` L.32-50, L.75-93), pas SQLite-vec/LanceDB. Index `vector/{rag_cdc,rag_spec}.index.json`. |
| (cg) | `module` existe au niveau **chunk** (`RagChunk` L.66) ET **document** (`RagDocumentMeta` L.35) ; `document_type` au document seulement ; `domain_tag`/`step` absents. |
| (ch) | **Piste A close** : retrieval PERTINENT (5/5 hits), **pas de Piste B** (filtre `searchRag(module)` prématuré). |
| (ci) | Smoke test KO (`cdc` → 0.69 sur doc `spec`) = **faux positif**, non bloquant, non-dette. |
| (cj) | Ingestion `ipc-2221.md` : contenu §1-7 uniquement, `module=spec`, qualité 100, 16 chunks, 0 chunk §8-9. |
| (dk) | Ordre de placement par centralité (pins distincts décroissants), départage IC > connecteur > passif puis ordre de déclaration DESIGN1. **Remplacé pour l'ordre global par (dp)** ; conservé pour le départage. |
| (dl) | `validateDesignRules` limitée aux règles concernant le candidat (`focusRef`) ; repli C2 = 6 positions à ≤ 5 mm de U1, choix de la plus proche. |
| (dm) | Juge de placement **déterministe** (`buildPlacementVerdict`, aucun LLM) : 0,5×score local + 0,3×routabilité + 0,2×règles → verdict FR. Juge LLM différé (Option 2, si budget arbitré). |
| (do) | Phase E — 20 innovations MGF en 3 vagues : E.1 électrique, E.2 assemblage, E.3 qualité. Anciens différés #4/#6/#9/#10 absorbés par E.2/E.3. |
| (dp) | Ordre **électrique** `U1 → C2 → R1 → R2 → C1 → R3 → D1 → J1` (découplage → timing → charge → connecteur) remplace (dk) pour l'ordre global. |
| (dq) | Ré-optimisation d'un composant référence : repli autour de la position courante (centre pour un IC au coin), cascade de re-validation des `fixed` dépendants à 2 mm de la broche cible, arrondi 2 décimales. |

### Cartographie du flux

Le flux global est :

`CDC1 → [IA + Module 1] → CDC2 → [IA + Module 2] → SPEC1 → [IA + Module 3] → DESIGN1 → [IA + Module 4] → GERBER1`

1. **CDC** : `CDC1` (texte libre) → `CDC2` (cahier des charges structuré).
2. **Compilation** : `CDC2` → `SPEC1` (spécification technique semi-structurée).
3. **Conception** : `SPEC1` → `DESIGN1` (design complet).
4. **Pose/Routage** : `DESIGN1` → `GERBER1` (fichiers de fabrication).

Chaque module est autonome et interchangeable ; l'IA est présente aux 4 étapes (compréhension, traduction, génération, optimisation).

### Module 1 — CDC : architecture à 3 niveaux

Le Module 1 transforme `CDC1` (texte libre) en `CDC2` (cahier des charges structuré et éditable) via 3 niveaux :

- **Niveau 1 — Moteur de Règles** : règles d'art déterministes ("si... alors...") codées en dur, garantissant la cohérence minimale.
- **Niveau 2 — Système Intelligent** : base de connaissances (corpus, datasheets, projets similaires) + apprentissage des corrections de l'utilisateur.
- **Niveau 3 — Système Créatif** : génération de solutions nouvelles et optimisation multi-critères (coût, taille, consommation, fiabilité).

À partir de `CDC1`, le Module 1 identifie 4 types de points : **clairs** (explicites), **flous** (ambigus), **absents** (manquants), **contradictoires** (incohérents). `CDC2` est éditable par l'utilisateur, et ses corrections alimentent l'apprentissage (Niveau 2).

### Architecture RAG locale

La BDD vectorielle est locale (poste Tauri), découplée de la BDD relationnelle web (Neon).

- **Technologie (aligné code, 2026-12-12)** : fichiers JSON + embedding local-hash — pas de SQLite-vec ni LanceDB. `src/lib/rag/vector.ts` L.32-50 (`embedText`, 256 dims) et L.75-93 (`writeVectorIndex`, L.81 = vecteur par chunk) ; index `vector/rag_cdc.index.json` et `vector/rag_spec.index.json`.
- **Périmètre réel de `searchRag` (2026-12-12)** : actif dans `source-components/route.ts` L.375, `design-engine.ts` L.254-255, `fab-engine.ts` L.80-81 (+ smoke `pipeline/url` L.254 et route `/api/rag/search` L.23) ; **absent de `analyze/route.ts` et `requirements/compile/route.ts`** (dette `D-RAG-M1-M2-NON-BRANCHE`).
- **Structure de citation** : `DesignSourceCitation` (`design/types.ts` L.43, L.82) couvre **DESIGN1 uniquement** ; **CDC2/SPEC1 n'ont pas de citation**.
- **Métadonnées** : `module` au niveau **chunk** (`RagChunk` L.66) et **document** (`RagDocumentMeta` L.35) ; `document_type` au niveau document seulement ; `domain_tag`/`step` **absents**.
- **Corpus (2026-12-12)** : **38 documents**, `module=cdc 9 / fab 15 / spec 14` (preuve : rapport Piste A §4, `META_TOTAL=38`).
- **Arborescence réelle (aligné code, 2026-12-12)** : `rag_data/rag_spec/{application_note,correction,datasheet,rule,standard}/` et `rag_data/rag_cdc/cdc_reference/` ; index vectoriel dans `vector/`. Les noms de fichiers et de dossiers portent le contexte.
- **3 sources prioritaires** : JLCPCB-KiCad-Library, CircuitSnips, TI Application Notes.

### Boucle de validation du Module 1

Le Module 1 fonctionne en boucle : chaque validation de l'utilisateur déclenche une nouvelle passe, jusqu'à un verdict VERT.

- **Flux** : `CDC1` → Module 1 (Passe 1) → `CDC2` préliminaire → Édition utilisateur → Module 1 (Passe 2) → Verdict **VERT/ROUGE`.
- **Interface** : liste rétractable de propositions à sélectionner (obligatoire / contextuel / optionnel).
- **CDC2** : texte technique rédigé par PartIVA, structuré en 7 sections (Contexte, Fonctionnel, Électronique, Mécanique, Fabrication, Qualité, Coût), avec sources citées.
- **Stockage** : `CDC2` + sélections + sources + horodatage.

### Innovations pour la coordination Modules 1-2

Les 8 innovations suivantes perfectionnent le passage, la coordination et les performances entre les Modules 1 (CDC) et 2 (Compilation).

| Innovation | Problème résolu | Impact |
|---|---|---|
| 1. Contexte Partagé (ProjectContext) | Rupture de contexte | Cohérence |
| 2. Cache de Calcul (CalculationCache) | Recalculs inutiles | Performance |
| 3. Négociation M1-M2 | CDC irréaliste | Cohérence |
| 4. Versionnage Sémantique | Pas de traçabilité | Traçabilité |
| 5. RAG Partagé avec Filtres | Duplication | Maintenance |
| 6. Feedback Loop SPEC1→CDC2 | Pas d'apprentissage | Apprentissage |
| 7. Tableau de Bord unifié | Pas de visibilité | UX |
| 8. Mode Simulation (dry-run) | Pas d'exploration | UX |

### Pont d'approvisionnement

Pipeline de normalisation en 5 couches qui transforme les données hétérogènes (PDF, HTML, Markdown, GitHub) en objets structurés pour la BDD relationnelle (règles d'art) et la BDD vectorielle (RAG_CDC, RAG_SPEC).

- **Architecture en 5 couches** : Collecteur → Normaliseur → Enrichisseur → Routeur → Indexeur.
- **Structure de données** : tables `Rule`, `RuleCategory`, `RuleApplication`, `RuleValidation`, `CdcReference`, `ComponentCatalog` (relationnelle) + table `chunks` (vectorielle).
- **Arborescence physique** : `rag_data/` (`RAG_CDC`, `RAG_SPEC`).
- **Scripts** : `collector.ts`, `normalizer.ts`, `enricher.ts`, `router.ts`, `indexer.ts`, `pipeline.ts`.
- **17 sources web identifiées** (JLCPCB-KiCad-Library, CircuitSnips, TI Application Notes, PCB Parts MCP Server, KiCad Custom DRC, JLCPCB DRC, Footprintku AI, Awesome PCB Workflow, Awesome KiCad Projects, pcb-designs (mp-se), AtlasPCB, T/ZSA 304-2025, IPC Standards, DigiKey/Octopart/Mouser, Archive Team, FireFish, KiCad Documentation).
- **Défis et mitigations** : hétérogénéité des formats, qualité des sources, volume, chunking sémantique, cohérence des embeddings, mise à jour périodique, doublons, licences.

### Boucle de validation du Module 3 (Conception)

La boucle du Module 3 fonctionne comme celles des Modules 1 et 2 : l'utilisateur modifie `DESIGN1`, clique sur « Vérifier », le Module 3 (Passe 2) rend un verdict VERT/ROUGE. La boucle ne s'arrête que sur un verdict VERT.

- **Flux** : `[SPEC1 + ProjectContext]` → Module 3 (Passe 1 : Génération) → `DESIGN1` préliminaire → Édition utilisateur → Module 3 (Passe 2 : Verdict) → VERT → `DESIGN1` validé → Module 4 (ROUGE → retour à l'édition).
- **Interface** : liste rétractable de propositions à sélectionner, critères typés (obligatoire Niveau 1, contextuel Niveau 2, optionnel Niveau 3) — ex: Netlist complète, Placement dans le cadre 30x30mm, Connecteur sur le bord supérieur, DRC/ERC, Simulation first-pass, Optimisations.
- **Verdict** : statut global VERT/ROUGE ; points bloquants (netlist incomplète, hors cadre, chevauchement, contrainte violée, DRC/ERC échoué, simulation échouée) ; points d'attention (optimisations refusées, points non traités, alternatives) ; historique (diff + décisions).
- **Stockage** : `DesignValidation` (id, design_id, verdict, points_bloquants, points_attention, optimisations_acceptees, optimisations_refusees, validated_by, validated_at, diff_from_previous) + `DesignSelection` (id, validation_id, criterion_id, selected_option, justification, selected_at).
- **Liens** : met à jour `ProjectContext`, réutilise `CalculationCache`, peut déclencher une négociation avec le Module 2, versionne `DESIGN1`, alimente le Tableau de Bord et le Mode Simulation.
- **Défis** : performance (< 5 s), complexité de l'interface (8 critères), négociation, traçabilité.

### Outils open source pour le Module 3 (Placement + Netlist)

Outils open source facilitant la pose (placement) et la génération de netlist pour le Module 3 (Conception), mostly Python natifs compatibles KiCad.

- **Traceforge** : agent IA open source KiCad (schémas, placement, routage, DRC/ERC depuis langage naturel). Architecture spec → schéma → PCB → pose/routage → vérification, proche du flux `SPEC1 → DESIGN1`. Peut servir de serveur MCP.
- **kicad-tools** : boîte à outils Python pour agents IA, sorties JSON, sans GUI KiCad. `PlacementOptimizer` (force-directed + algorithmes évolutifs), interface de raisonnement pour LLM, parse schématiques → netlist. **Option A privilégiée** (moteur d'exécution).
- **pyplacer** : placement autonome (BSD) par recuit simulé, lit `.kicad_pcb` non placé → nouveau fichier placé. Léger, cartes peu denses. **Option C** (placement rapide).
- **circuit-weaver** : automatisation KiCad, commande `optimize-placement` depuis YAML, génère `.kicad_sch` + validation stricte, compétence `kicad_pcb_place` (placement guidé).

**Recommandation** : `kicad-tools` (moteur d'exécution) et `Traceforge` (référence workflow complet) sont les plus adaptés au flux « IA + règles + BDD ».

### État réel de l'implémentation (2026-12-04)

Les Modules 1-3 sont implémentés dans les chemins réels (pas dans les dossiers canoniques). Voir `docs/roadmap/ROADMAP_EVOLUTION.md` section « État réel de l'implémentation (2026-12-04) » pour le détail complet (chemins, tables Prisma, tests, dettes).

Tables Prisma : 30 modèles dont `CDCDocument` et `CDCSelection`. Architecture BDD hybride documentée dans `docs/ARCHITECTURE_BDD.md`.

### Règles d'or (version 2026-12-04)

Les 20 règles d'or transversales (R1 à R18 conservées, R19 conservée, **R20 — Alignement Documentaire sur le Code** ajoutée) sont définies dans `docs/gouvernance/REGLES_OR.md`.

### Règles d'or

Les 19 règles d'or transversales (dont R11 — Guidage par les Règles d'Art, R12 — RAG Local et Structuré, R13 — Validation Itérative du CDC, R14 — Contexte Partagé et Négociation, R15 — Versionnage et Traçabilité des Décisions, R16 et R17 — Pont d'Approvisionnement et Qualité des Données, R18 — Validation Itérative du Design et R19 — Outils d'Exécution du Module 3) sont définies dans `docs/gouvernance/REGLES_OR.md`.

### Roadmap d'évolution

La feuille de route en 4 chantiers est définie dans `docs/roadmap/ROADMAP_EVOLUTION.md`.

### 5 dernières sessions

| ID | Date | Objet | Statut |
| --- | --- | --- | --- |
| E2E-WORKFLOW-SMOKE-FIX | 2026-12-25 | Fix workflow-smoke.spec.ts (setup gates réels cdcValidated/componentsCount) + rerun 10/10 vert + dette D-E2E-WORKFLOW-SMOKE-2-FAILED résolue | ✅ PR #536 merge 395d217 |
| V8-D-5 / T3 | 2026-11-15 | Automatisation E2E panneaux rétractables (3 tests, viewport) | ✅ |
| D-REGISTRE-ETAT-NETTOYAGE | 2026-11-15 | Nettoyage DETTES.md (triplon, entrées résolues, anomalie L13) | ✅ |
| V8-D-7 (a→g) | 2026-11-16 | PCB Design Studio : modèle Prisma, formulaire, bibliothèque, AI Engine, checkpoints, UI | ✅ |
| FIX-DOC-REPRISE | 2026-11-17 | Mise à jour traçabilité post-`216ed3e` (HEAD, statut, §Écarts détectés, requalification D-V8-D-4) | ✅ |
| FIX-DOC-DECISIONS-AP | 2026-11-17 | Solde S1 : (ap-1..ap-5) + L60/L61 dans `DECISIONS.md`, v8.2, clause de clôture | ✅ |
| P1 → P3 | 2026-11-17 | Revert `playwright.config.ts` (300_000), dette `D-E2E-PREEXISTANT-FAILURES`, amendement + commit `e1f63db` du doc sidecar, requalification `D-V8-D-4` | ✅ |
| P4 | 2026-11-17 | Leçons L62→L73 dans `DECISIONS.md` §7 + passage v8.3 + clause de clôture | ✅ |
| P5.1a | 2026-11-17 | `DECISIONS.md` §14 (14 entrées V8-D-8 → V8-D-13) + `INDEX.md` (entrée P5) | ✅ |
| P5.1b | 2026-11-17 | DETTES.md : `D-V8-D-8-E2E-NON-PROUVE` + recoupe D-V8-D-4 ; `PROMPT_DE_REPRISE.md` v8.4 | ✅ |
| P6.1a-ii | 2026-11-17 | Rejeu `--project=pcb` : 62 passed / 1 skipped / 0 failed (388 s) | ✅ |
| V8-D-14 | 2026-11-18 | Desktop Tauri fonctionnel (sidecar, auth réelle, PCB Studio, KiCad IPC, MSI/NSIS) | ✅ |
| V8-D-14 (merge) | 2026-11-19 | Merge PR #129 (`88fcaff`) — desktop Tauri + gouvernance v8.6 | ✅ |
| P6.3-b-2 | 2026-11-19 | Câblage GlbViewer multi-sources Niveau 1 (`28198eb`) | ✅ |
| P6.3-c1 | 2026-11-19 | Overlay Comparer SVG 4 couches + spec E2E geometric canvas — PR #131 (`b193259`) | ✅ |
| P6.3-c2 | 2026-11-19 | Fix Next.js 16.4.6 + anti-FOUC next-themes — PR #130 (`40b3850`) | ✅ |
| D-MGF-SHORT-FAUX-POSITIFS + HEAD 5ef3178 | 2026-12-22 | Requalification Résolu (limitation acceptée / prototype) + alignement PROMPT sur HEAD réel — PR #472 | ✅ |
| P7 | 2026-11-19 | Fix Cloudinary (logs) + migration `images.remotePatterns` + Roadmap P7 (D-V8-D-4) — PR #133 (`262a788`) | ✅ |
| P8 | 2026-11-19 | Câblage OCCT dans `VisualComparisonOverlay` (Canvas Three.js + fallback SVG) + `P8_STATUS.md` — PR #135 (`61c7471`) | ✅ |
| P9 | 2026-11-19 | Branchement défensif des données CAO (`layers`) dans la page projet + `P9_STATUS.md` — PR #137 (`20332f6`) | ✅ |
| P10 | 2026-11-19 | Migration Prisma `cadFileUrl`/`cadFileName` + activation du rendu CAO + `P10_STATUS.md` — PR #139 (`e291ae5`) | ✅ |
| Fast-Track P7 | 2026-11-19 → 2026-11-22 | Dashboard PCB, CDC client, analyse IA, placement KiCad, fiabilité et capitalisation (V1-V44) | ✅ |
| Post-Fast-Track | 2026-11-21 → 2026-11-22 | A2.5, LLM multi-provider, compilation CDC, sourcing composants, empreintes KiCad, canvas | ✅ |
| SYNC-1 → SYNC-4 | 2026-11-22 | Clôture documentaire (E10/E11/E12), commit post-Fast-Track, merge `master` (PR #141) | ✅ |
| PR #143 | 2026-11-22 | Fix chemin plateau KiCad (`normalizeBoardPath` Windows → POSIX + override `PARTIVA_KICAD_BOARD`) — `d75c75a` | ✅ |
| PR #146 | 2026-11-22 | Fix `normalizeBoardPath` platform-aware (win32 conserve le chemin drive, POSIX → `/c/x`) — `030c2d5` | ✅ |
| PR #148 | 2026-11-22 | Bundle plateau KiCad réel + tracing du build Vercel + doc `PARTIVA_KICAD_BOARD` — `9b84159` | ✅ |
| PCB desktop (PR #153) | 2026-11-23 → 2026-11-24 | `tauri dev`, drag-drop live, sync KiCad IPC, audit magasin DT, netlist LLM + placement déterministe | ✅ |
| P11 A→J (PR #153) | 2026-11-24 | Anti-fuite quota LLM : 0 appel sur CDC inchangé, cooldown/cache L2 persistants, coupe-circuit 200 k tokens/jour (200 000 tokens, cf. DEFAULT_DAILY_TOKEN_BUDGET dans src/lib/utils/llm-budget.ts), fallback 9 providers, build Turbopack corrigé — merge `fbf4daa` | ✅ |
| 2.1 / 2.2 / 2.3-A / 2.3-B / 2.3-C | 2026-12-03 | Instrumentation LLM + validation coupe-circuit 200k + dette modèles obsolètes + régénération v8.19 — commit `8f3a11a` | ✅ |
| RAG Piste A + R20 | 2026-12-12 | Ingestion `ipc-2221.md` filtrée §1-7 (16 chunks, 0 §8-9), index 787, retrieval PERTINENT ; alignement R20, 4 dettes, 5 décisions, v8.33 | ✅ |
| kicad-tools M3 (lots 0-2) | 2026-12-12 | Évaluation 4 outils de pose (kicad-tools 3.00/3 retenu), spec v1.2, bridge `kct` (doctor/placement/check), 2 routes API, 10/10 tests, doc `PARTIVA_KCT_CLI`, clôture sur le code — runtime suspendu (Docker) | ✅ |
| MGF Axe 1 → D + fix canvas | 2026-12-14 | Board réel 70×55, juge de placement FR, erreurs `R1`/`R1-bis`, netlist déterministe, placement-state, canvas lit l'état — commits `1d14c40` → `f433e78` | ✅ |
| Phase E roadmap + E.1 | 2026-12-15 | `(do)`/`(dp)` tracés, ordre électrique, table d'offsets de pins statique, distances broche-à-broche (découplage/timing) — `2d85f1d` | ✅ |
| Fix UI compteur + empilement | 2026-12-15 | `nextRef` = premier pending, compteur = fixed/total, repli local, cascade dépendants, arrondi 2 décimales, isolation tests — `d0b62dc`, `8e32187` | ✅ |

---

## 3. Décisions clés (validées) — voir §2

---

## 4. Prochaine action attendue


**Note v8.68 (2026-12-25, HEAD 395d217)** : session E2E-WORKFLOW-SMOKE-FIX close (PR #536, merge 395d217). `workflow-smoke.spec.ts` corrigé (setup aligné gates réels computeWizardState : status DB requirements_validated pour cdcValidated, PcbComponent DB minimal pour componentsCount>0). Rerun ciblé vert 10/10 (54.8s, E2E_EXIT_CODE=0). Dette `D-E2E-WORKFLOW-SMOKE-2-FAILED` créée puis résolue. Prochaine étape inchangée (4 priorités §4 : 1 UI Valider emplacement, 2 E2E check-kct, 3 RAG topo reporté, 4 Neon P1001 hors portée).
**Note v8.67 (2026-12-22, HEAD b5b974d)** : clôture définitive de session D-MGF-SHORT-FAUX-POSITIFS — PR #475 mergée (note v8.66, Commit HEAD aligné 3d7c49d). Session close : dette requalifiée Résolu (limitation acceptée / prototype), drift HEAD résolu, arbre propre. Aucune autre action documentaire attendue pour cette session. Priorités §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.66 (2026-12-22, HEAD 3d7c49d)** : clôture finale D-MGF-SHORT-FAUX-POSITIFS — PR #474 mergée (note v8.65, Commit HEAD aligné c19e2b9). Session close : dette requalifiée Résolu (limitation acceptée / prototype), drift HEAD résolu, arbre propre. Priorités §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.65 (2026-12-22, HEAD c19e2b9)** : clôture documentaire D-MGF-SHORT-FAUX-POSITIFS — PR #473 mergée (note v8.64, ligne session, Commit HEAD aligné). Écart 4af69f8 x2 accepté (ligne 6 factuelle + note v8.64 descriptive). Priorités §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.64 (2026-12-22, HEAD 1c5a5d6)** : D-MGF-SHORT-FAUX-POSITIFS requalifiée Résolue (limitation acceptée / prototype) — PR #472 mergée (checks verts). Drift HEAD corrigé (4af69f8 -> 5ef3178, 3 champs). Écart accepté : 1 occurrence 4af69f8 résiduelle ligne 6 = nom de branche factuel PR #471 (non falsifié, charte §10).

**Note v8.63 (2026-12-20, HEAD 5328e39)** : alignement `Commit HEAD` sur HEAD réel `5328e39` (PR #404). Dettes actives inchangées. Priorités v8.62 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.62 (2026-12-20, HEAD da300b8)** : alignement `Commit HEAD` sur HEAD réel `da300b8` (PR #402). Dettes actives inchangées. Priorités v8.61 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.61 (2026-12-20, HEAD 92c0b68)** : alignement `Commit HEAD` sur HEAD réel `92c0b68` (PR #400). Dettes actives inchangées. Priorités v8.60 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.60 (2026-12-20, HEAD e939e55)** : décision `D-GIT-BRANCH-HYGIENE` Axe 1=A / Axe 2=B documentée (PR #398, merge `e939e55`, override Vercel rate-limit) ; dette reste Partiellement résolu — Active (17 branches locales + 297 refs remote non touchées) ; reste : revue humaine 8 branches, arbitrage remote, décision PR ouvertes #11/#9/#27/#14. Priorités v8.59 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.59 (2026-12-20, HEAD 8be2e79)** : alignement doc sur HEAD réel `8be2e79` (PR #395 clôture v8.58 + PR #396 MAJ `D-GIT-BRANCH-HYGIENE` 23 suppressions / 17 restantes). `D-GIT-BRANCH-HYGIENE` : 23 suppressions / 17 restantes (master + 13 non-mergées + 3 refusées `-d`) ; 297 refs origin/* non touchées ; arbitrage coordinateur requis (Axe 1 : 13 non-mergées ; Axe 2 : 3 refusées `-d` ; remote hors périmètre). Priorités v8.58 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée).

**Note v8.58 (2026-12-20, HEAD 4fcead9)** : `D-GIT-BRANCH-HYGIENE` — suppression 21 branches mergées locales (`git branch -d`, aucun `-D`, aucune action remote). 17 restantes : master + 13 non-mergées + 3 refusées `-d` (`docs/audit-freerouting`, `feat/v6-c-photo-search`, `fix/desktop-dev-server-lock` ; merged HEAD mais non mergées dans remote-tracking origin/*). 297 refs origin/* non touchées. Arbitrage coordinateur encore requis pour 13 non-mergées + 3 refusées + remote. Priorités v8.57 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon distant/P1001 hors portée).

**Note v8.57 (2026-12-20, HEAD 3ff039b)** : décision `(dt)` ACTÉE (Option A, PR #392) ; `PROCEDURE_INTERACTION.md` §5 alignée ; `D-PROCEDURE-5-VS-PRATIQUE` résolu. Plus d'arbitrage `(dt)` en attente. Options restantes : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topo reporté ; (4) Neon distant/P1001 hors portée.

**Note v8.56 (2026-12-20, HEAD 6d6e66d)** : alignement `Commit HEAD` sur HEAD réel `6d6e66d` (PR #390). Dettes actives inchangées. Priorités v8.55 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon distant/P1001 hors portée ; 5 arbitrage `(dt)` PROPOSÉ).

**Note v8.55 (2026-12-20, HEAD 164eb34)** : Option 1 `D-NET-COMPLETENESS-ISSUES` résolu (PR #387 code + PR #388 doc) ; preuve déterministe `simplicite`/`routage`/`contraintes` gate.ok=true, completenessIssues=0. Cumul 2026-12-20 : Lots A/B/C (PR #383-#385) + Option 1 (PR #387-#388). `D-NET-LED-PIN-MAPPING` résolu (Lot B #384). Dettes actives notables inchangées. Priorités v8.54 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon distant/P1001 hors portée ; 5 arbitrage `(dt)` PROPOSÉ).

**Note v8.54 (2026-12-20, HEAD 5372df0)** : 3 lots `D-NET-COMPLETENESS-ISSUES` clôturés. Lot A (PR #383, merge 1ccae6f) : fixture R3 corrigée + tests lot2/3/4 adaptés (fixture `data/` gitignored, modification locale non commitée). Lot B (PR #384, merge adb4bd8) : mapping D1 A/K→pads 1/2 (table sourcée KiCad LED_THT, `src/lib/net/pin-mapping.ts`, normalisation dans `inference.ts`, 24/24 lot2-4 + 39/39 net). Lot C (PR #385, merge 5372df0) : doc dette. `D-NET-LED-PIN-MAPPING` résolu. `D-NET-COMPLETENESS-ISSUES` partiellement résolu (reste 2 orphelins U1.3/R3.1 sur variante `contraintes` — OUT exclu par règle `proposals.ts` L99-L101 inchangée ; décision coordinateur requise : inclure OUT dans contraintes, accepter les 2 orphelins, ou requalifier la règle de gate). Normalisation EOL 5 hunks (non sémantique) dans PR #385. Priorités v8.53 §4 conservées (1 UI Valider emplacement — bloqué projet éligible ; 2 E2E check-kct — bloqué env ; 3 RAG topo reporté ; 4 Neon P1001 hors portée ; 5 arbitrage `(dt)` PROPOSÉ).

**Note v8.53 (2026-12-20, HEAD 75c310c)** : alignement `Commit HEAD` sur HEAD réel `75c310c` (PR #381). Inventaire dettes actives (73, hors D-GIT-BRANCH-HYGIENE partielle encore Active) : aucun quick win propre restant. Options (arbitrage coordinateur) : (1) suite D-GIT-BRANCH-HYGIENE (13 non mergées / 8 cas particuliers / 281 refs remote) ; (2) `(dt)` D-PROCEDURE-5-VS-PRATIQUE (PROPOSÉ) ; (3) NET (A1-A7, completeness/ERC/graph) ; (4) débloquages externes/runtime (UI Valider emplacement, kct+DB, RAG topo corpus, Neon distant, datasheets) ; (5) dette test ciblée après preuve. Priorités v8.52 §4 conservées.

**Note v8.52 (2026-12-20, HEAD e345b2f)** : correction champ `Commit HEAD` dans `PROMPT_DE_REPRISE.md` (PR #380) ; doc alignée HEAD `e345b2f`. Dettes actives inchangées. Priorités (conservées v8.51 §4) : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topologique C.1 reporté (corpus absent, Option A) ; (4) Neon distant/P1001 hors portée ; (5) arbitrage coordinateur `(dt)` en attente (PROPOSÉ).

**Note v8.51 (2026-12-20, HEAD b74e016)** : `D-ESLINT-IGNORE-DEPRECATED` résolu (PR #376 config : migration `.eslintignore` → `eslint.config.mjs` ignores, ajout `docs/**`, aucun ignore retiré, lint EXIT 0 sans warning ; PR #377 MAJ dette). `D-GIT-BRANCH-HYGIENE` partiellement résolu (PR #378 MAJ dette) : 219 branches locales mergées supprimées via `git branch -d` (aucun `-D`, aucune action remote) ; restent 22 branches locales (master + 13 non mergées dont 4 PR ouvertes/1 rescue WIP + 8 cas particuliers) ; 281 refs `origin/*` non touchées. Cumul 2026-12-20 : 9 dettes stale requalifiées + `D-ESLINT-IGNORE-DEPRECATED` résolu + `D-GIT-BRANCH-HYGIENE` partiel. Priorités (conservées) : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topologique C.1 reporté (corpus absent, Option A) ; (4) Neon distant/P1001 hors portée ; (5) arbitrage coordinateur `(dt)` en attente (PROPOSÉ).

**Note v8.50 (2026-12-20, HEAD b8b97e9)** : 4 dettes NET stale requalifiées (PR #370 D-NET-DEBT-SOLD-FAUX, PR #371 D-NET-LOT1-PREREQUIS-E2, PR #372 D-NET-KCT-DRC-DOUBLE, PR #373 D-NET-DECOUPLING-DISTANCE, réconciliation ETAT_COURANT L48). Cumul 2026-12-20 : 4 dettes stale requalifiées (PR #366/#367/#368) + 4 dettes NET stale requalifiées (PR #370-#373) = 8 dettes stale requalifiées. Contradiction ETAT_COURANT L48/L79 réconciliée (PR #373). Priorités (v8.49 §4 conservées) : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topologique C.1 reporté (corpus absent, Option A) ; (4) Neon distant/P1001 hors portée ; (5) arbitrage coordinateur `(dt)` en attente (PROPOSÉ).

**Note v8.49 (2026-12-20, HEAD 9d52e32)** : 4 dettes stale requalifiées (PR #366 D-NEXT-IMAGES-DOMAINS-DEPRECATED, PR #367 D-NET-DECOMPOSITION-DUP, PR #368 D-CLOUDINARY-KEY-LOGGED). Override Vercel rate-limit documenté (PR #366, décision coordinateur explicite ; checks GitHub Actions/Sourcery verts). Correction texte upload.ts (3 logs CLOUDINARY différents, préfixes `UPLOAD-CLOUDINARY-REST*`, sans fuite `api_key`). Dettes actives notables inchangées. Priorités (v8.48 §4 conservées) : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topologique reporté (corpus absent, Option A) ; (4) Neon distant/P1001 hors portée ; (5) arbitrage coordinateur `(dt)` PROPOSÉ.

**Note v8.48 (2026-12-19, HEAD d567629)** : session 2026-12-19 (suite 5) clôturée. 3 dettes résolues cette suite : D-RAG-DOUBLON-TITRE (PR #359/#360), D-NET-GATE-VS-STATUS (PR #361/#362), D-NET-CONFLICT-SCOPE (PR #363/#364). Cumul session 2026-12-19 (suites 4+5) : 4 dettes Basse résolues (D-RAG-UI-KEY-DUPLICATE, D-SPLIT-FLEX1-DEAD, D-DELTA-SPLICE-NOOP, D-RAG-DOUBLON-TITRE) + 2 dettes NET résolues (D-NET-GATE-VS-STATUS, D-NET-CONFLICT-SCOPE) + 1 stale requalifiée (D-V8-B-1-C-NOUVEAU-DOUBLON, PR #357). Dettes actives notables inchangées : D-UI-VALIDER-EMPLACEMENT-NON-PROUVE, D-KCT-CHECK-NON-E2E-LOCAL, D-MGF-RAG-TOPOLOGIQUE-REPORTE, D-RAG-PONT-NON-EMIS/SCRIPTS-NON-PROUVE, D-PROCEDURE-5-VS-PRATIQUE (dt PROPOSÉ), D-NET-PIN-DATA-ABSENT. Priorités : (1) UI Valider emplacement — bloqué projet éligible ; (2) E2E check-kct — bloqué env ; (3) RAG topologique reporté (corpus absent, Option A) ; (4) Neon distant/P1001 hors portée ; (5) arbitrage coordinateur `(dt)` PROPOSÉ. État réel : `docs/etat/ETAT_COURANT.md` / `docs/sessions/PASSATION.md`. Notes historiques conservées.

**Note v8.34 (2026-12-12)** : module `kicad-tools` M3 clos sur le code (lots 0-2 + note §8.1), validation runtime suspendue faute de Docker/Postgres. Prochaine action = choix coordinateur : lever Docker pour reprendre (c)→(a)→(b), ou nouveau chantier. Historique conservé ci-dessous.

**Migrations LLM appliquées (2026-11-24)** : `20261124120000_add_llm_state` (cooldown + cache L2 + `cdcHash`) et `20261124130000_add_llm_daily_usage` (compteur journalier) déployées avec succès ; `prisma migrate status` = *Database schema is up to date*. Drift historique résolu : `migrate resolve --applied` sur `20261123130000_add_component_type`, `20261123140000_add_component_stock`, `20261123150000_add_sourcing_cache` (colonnes déjà présentes en base). Prochaine action : revalider le coupe-circuit et le cache partagé en environnement réel (logs `[LLM:usage]`, `[LLM:budget]`).

*Note v8.17 (2026-11-24) : PR #153 mergée (`fbf4daa`). Vérifications : typecheck ✅, lint ✅, vitest 351/351 ✅, prettier ✅, prisma validate ✅, 4 checks CI verts (Build/TypeScript/ESLint+Prettier/Vercel).*

*Note v8.18 (2026-12-03) : corrections responsives administration — branche `fix/admin-shell-header-junction` mergeée sur `master`. Travaux effectués : (1) header admin/client unifié `bg-sand`+`border-border` (suppression `bg-sand/95`/`border-ink/10`/shadow/blur) pour bandeau continu; (2) sidebar mobile drawer `w-72` avec backdrop, Échap close, scroll lock, close-on-route-change; (3) labels masqués sous `lg`, icône-only logout; (4) tables tokens Tailwind v4 (`border-border`, `bg-muted/50`, `text-muted-foreground`, `hover:bg-muted/40`); (5) grids empilées `parametres` (1→2 cols `sm:`), `projets` `min-w-[640px]`, `CatalogTable` `min-w-[720px]`; (6) `kicad-file-input` largeur fluide; (7) validation Playwright 3 formats × 8 routes : 0 overflow horizontal, 0 erreur console, drawer ouvert/fermé. Vérifications : `npm run typecheck` ✅, `prettier --check` ✅, validation visuelle Playwright ✅. Aucun artefact `scripts/tmp-*.mjs` conservé.*

*Options restantouvertes : (a) validation finale icônes sidebarrétractée ; (b) confirmation par coordinateur du rendu mobile/desktop ; (c) intégration docs gouvernance ; (d) synchronisation DETTES/DECISIONS ; (e) poursuite P11 quota LLM ; (f) C3 canvas lisible ; (g) validation E2E admin ; (h) nettoyage dettes résiduelles. (Aucune nouvelle étape code sans spec — charte §9.)*

*Note v8.15 (2026-11-22) : Fast-Track P7 clos (44 étapes V1-V44), post-Fast-Track commité (`20e5993`), clôture documentaire (`57b0b00`), correctifs ESLint CI (`11220be`), fix chemin plateau KiCad (`36302a6`), fix `normalizeBoardPath` platform-aware (`030c2d5`), merge `master` via PR #146. `D-FT-P7-PRISMA-DRIFT` soldée (migration `20261120154239`) ; `D-FT-P7-HEAD-DIVERGENCE` soldée par ce merge. Vérifications : typecheck ✅, 344 tests / 40 fichiers ✅, prettier ✅, lint ✅, 3 checks CI verts.*

*Note v8.16 (2026-11-22) : plateau KiCad réel `carte-test.kicad_pcb` (158 532 octets) versionné dans `src/lib/pcb/boards/` et tracé dans le bundle via `outputFileTracingIncludes` (PR #148, merge `e3085a9`). Variable `PARTIVA_KICAD_BOARD` posée sur Vercel Production et Preview. Vérifié en production après déploiement : `Fichier KiCad introuvable : /c/Users/pc/.../carte-test.kicad_pcb` a disparu de la page admin ; l'erreur restante est `Python KiCad introuvable (PARTIVA_KICAD_PYTHON ou installation KiCad)`, émise après `existsSync()`/`readFileSync()` — le plateau est chargé et prêt. **Décision C.4** : « Valider et placer dans KiCad » exige le mode hybride Tauri desktop/web ; la production web est suffisante à ce stade. C3 non démarré.*

*Options restant ouvertes : (a) C3 — canvas lisible ; (b) C4 — validation IPC sur le projet officiel `cmwo3y9z50000nsfc1ci309ll` ; (c) C5 — UX (chemin KiCad lisible, suppression, finitions) ; (d) synchronisation inverse KiCad → app ; (e) confirmation visuelle du placement par le coordinateur ; (f) mesure des faux positifs `cdc-quality` sur le golden set ; (g) runner live du golden set ; (h) nettoyage des orphelins ; (i) P11 — preuve E2E WebGL (solder `D-V8-D-4`) ; (j) `D-E2E-PREEXISTANT-FAILURES` — rejouer les 60 specs `admin/user/viewer/workspace/public` ; (k) dettes `D-PCB-*` basses. (Aucune nouvelle étape code ne doit être inventée sans spec — charte §9.)*

---

## 5. Fichiers de référence

- `docs/gouvernance/PROCEDURE_INTERACTION.md` — règles (source unique)
- `docs/gouvernance/PROCEDURE_IA_INTERNE.md` — rôle exécution
- `docs/gouvernance/PROCEDURE_COORDINATEUR.md` — rôle coordinateur
- `docs/gouvernance/CHARTE.md` — principes généraux
- `docs/etat/ETAT_COURANT.md` — état détaillé
- `docs/etat/DETTES.md` — dettes complètes
- `docs/etat/DECISIONS.md` — décisions complètes
- `docs/sessions/INDEX.md` — historique sessions
- `docs/roadmap/ROADMAP_EVOLUTION.md` — feuille de route 4 chantiers
- `docs/gouvernance/REGLES_OR.md` — 10 règles d'or transversales

**Instruction** : si l'IA externe a besoin de détails, demander à l'utilisateur de coller le fichier. Ne pas supposer.

---

## 6. Règle de régénération

Ce fichier doit être régénéré à chaque fin d'étape via le prompt `V8-<étape>-reprise`.

Structure à mettre à jour :
- Date, Commit HEAD, Dernière étape close, Prochaine étape
- Décisions clés (ajouter les nouvelles)
- 5 dernières sessions (ajouter la nouvelle)

---

## 7. Contraintes d'exécution (actées 2026-11-11)

- **R2** : 2 acteurs (coordinateur-exécutant + IA externe).
- **Wrapper Kilo** : `bash` Kilo = PowerShell, autorisé.
- **Longueur** : subdiviser en sous-étapes si dépassement de la limite d'acceptation.
- **Preuves brutes** : obligatoires (L50/R9). Un rapport n'est pas une preuve.
- **L59** : substituer tout placeholder `<hash>` / `<PR_NUMBER>` avant exécution.
- **L60** : pas de backtick `` ` `` dans les chaînes à guillemets doubles — utiliser `[char]96`.
- **L88** (à consigner en P7, proposition IA externe 2026-11-19) : `Select-String -Pattern '^## X'` sur `Get-Content -Raw` ne matche pas les débuts de ligne (mode `-Raw` = chaîne unique). Utiliser `Select-String -Path` (ligne par ligne) ou `(?m)^## X` (mode multiline). Preuve : Bloc 3 vs [5.1] de la session P6.3-a.

---

## État au 2026-12-15 (fin de session)

### Dépôt
- HEAD : `8e32187`
- Arbre : propre
- Stashes : 3 intacts
- Flag : `PARTIVA_MGF_AUTO_ADJUST` = **OFF**
- Tests MGF : **82/82 verts** (11 fichiers : mgf, mgf-judge, mgf-board, placement-state, place-component, design-rules, placement-judge, board-render-state, pin-offsets, placement-ui, place-cascade)
- Typecheck / lint : OK

### Chaîne MGF (workflow nouveau) — statut
| Étape | Objet | Commit |
|---|---|---|
| A | `placement-state.json`, ordre par centralité `(dk)` | `e71763f` |
| B | `initPlacementState` branché dans `generate`, idempotent | `57122c8` |
| C | 1 clic = 1 composant, `Placer tout`, `Re-optimiser` | `c732ca4` |
| Axe 2 | Règles DESIGN1 vérifiées (C2 ≤ 5 mm de U1) | `ea39532` |
| D | Juge de placement déterministe (FR, score combiné) | `3dceb45` |
| Fix canvas | `board/render` lit `placement-state.json` (proposition > état > BDD) | `f433e78` |
| Phase E | Roadmap `(do)` + ordre électrique `(dp)` + E.1 pin-offsets | `2d85f1d` |
| Fix UI | `nextRef` = premier pending, compteur = fixed/total | `d0b62dc` |
| Fix empilement | Repli local, cascade dépendants, arrondi 2 décimales | `8e32187` |

### Conditions de reprise (runtime UI)
- Lancer `tauri dev` : `cd F:\PartIVA\desktop` puis `$env:PARTIVA_DEV_WEBPACK='1'; npm run tauri:dev` (port **3100**, IPv6 `[::1]`).
- Auth admin Tauri : `/api/auth/sign-in/email` avec `PARTIVA_LOCAL_ADMIN_*` de `.env.local` (session `better-auth.session_token`).
- Projet testé : `cmxcgfelq00002ofc4sty18if` ; BDD locale `prisma/dev.db` ; board réel 70×55 origine (0,0) via `resolveMfgBoard`.
- État courant : `placement-state.json` = 8 `fixed`, `currentIndex=1`, `order=U1,C2,R1,R2,C1,R3,D1,J1` ; U1(35,27.5), R1(37,26.23), R2(40.81,30.04), C1(43.31,28.77), C2(43.31,23.69), D1(38,22), J1(3,39). `adopted.json` / `placement-proposals.json` absents.
- Ne pas cliquer « Appliquer cette proposition » (chemin obsolète) ; utiliser les boutons du flux `placement-state`.
- Budgets LLM (UTC 2026-12-15) : gemini ~42k / 200k, groq/cloudflare épuisés la veille → repli déterministe possible.

### Reste à faire
- Validation runtime UI du correctif (`Re-optimiser U1` → pas `(8,8)`, cascade visible, `PIN_GAP ≈ 2 mm`).
- Phase E.2 (assemblage) puis E.3 (qualité).
- Axes 6-10 : `ragHits` persistés au run initial, bouton « Valider emplacement » réactivé, itération 0 persistée, badge mode dégradé, réétalonnage du proxy de congestion.
- Dettes ouvertes notables : `D-MGF-CONSENSUS-COUT-LLM`, `D-MGF-RAG-NON-ATTACHE`, `D-MGF-JUSTIFICATION-HORS-SUJET` (partiellement traitée par E.1), `D-LLM-BUDGET-EPUISE`, `D-UI-NETS-REJET-REGENERATION`.

---

## État au 2026-12-14 (fin de session) — historique

### Dépôt
- HEAD : `a029227`
- Arbre : propre
- Stashes : 3 intacts
- Flag : `PARTIVA_MGF_AUTO_ADJUST` = **OFF**

### Chantier 6 - Middlewares de jugement MGF
| Phase | Statut | Commits |
|---|---|---|
| A - `ensureBoardFresh` | ✅ Clos | `68c11b2` |
| B - correction séquentielle persistée | ✅ Clos | `a6c7a80` + `c94156f` |
| C - `evaluate-move` + verrouillage + rapport | ✅ Clos (partiel) | `99d1ff2` + `b4e76c5` + `9d87f1b` + `0c63430` |
| C-bis - flag + auto-adjust + audit | 🔄 En cours | `70da17f` + `a029227` |

### C-bis - reste à faire (session fraîche)
- Étape 3 (flag OFF) : provoquer un blocage spatial → `autoAdjustment` calculé, `applied:false`, badge, aucune application, audit `mgf-auto applied:false`.
- Étape 4 (flag ON) : `PARTIVA_MGF_AUTO_ADJUST=true`, redémarrer le serveur, rejouer → `applied:true`, boutons Appliquer/Rejeter, application canvas (`place/batch`), audit `mgf-auto applied:true` ; rejet → rollback, audit `user-reject`.
- Étape 5 : flag OFF restauré.

### Conditions de reprise
- Auth admin Tauri : session API ADMIN « ahmed » via `/api/auth/sign-in/email` (identifiants dans `.env.local`, `PARTIVA_LOCAL_ADMIN_*`).
- Instance Tauri : `localhost:3100`, projet `cmxcgfelq00002ofc4sty18if`.
- `appliedRunId` (localStorage `pcb-mgf-applied:<pid>`) : `e211977f-d4f6-44be-9f86-b33e39a62206` (proposition #6).
- `adopted.json` : runId #6.

## Dettes NET restantes (2026-12-21)
Chantier NET clos en prototype (2026-12-21) — 0 dette NET active/partielle. Les 4 dettes restantes (D-NET-PIN-VALIDATION-U1-LDO, D-NET-COMPAT-NEEDS-REVIEW, D-NET-INFERENCE-LLM-NON-PROUVE, D-NET-ACTEURS-CONFUS) sont requalifiées résolues en acceptation prototype. Voir docs/etat/DETTES.md pour les limites factuelles conservées (variante AMS1117 non résolue, seuils relatifs U1, VOH/VOL conditionnels, Evidence llm absente).

### Dettes actives
`D-MGF-CANVAS-MOVE-NO-UNIT-TEST`, `D-UI-P0-RUNTIME-NON-PROUVE`, `D-MGF-SHORT-FAUX-POSITIFS`, `D-UI-PLACEMENT-CARD-NONDETERMINISTE`, `D-MGF-MOVE-EMPREINTE-BBOX`, `D-UI-TEST-AUTOMATISE-BOUTON-ABSENT`.
