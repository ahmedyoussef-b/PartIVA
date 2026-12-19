# PASSATION DE SESSION — PartIVA

**Type :** Procédure opérationnelle de passation (IA externe ↔ IA interne)
**Statut :** Actif
**Dernière mise à jour :** 2026-12-19

## 1. Objet

Ce fichier formalise le procédé de communication qui fonctionne entre l'IA externe (pilotage) et l'IA interne (exécution dans le repo). Il complète (sans remplacer) les documents de gouvernance :
- `docs/gouvernance/CHARTE.md`
- `docs/gouvernance/PROCEDURE_COORDINATEUR.md`
- `docs/gouvernance/PROCEDURE_IA_INTERNE.md`
- `docs/gouvernance/PROCEDURE_IA_EXTERNE.md`

## 2. Procédé de communication IA externe ↔ IA interne

### Mode
- Prompts d'exécution directs, enchaînés, **sans aller-retour coordinateur** (sauf blocage/GO explicite requis).
- L'IA externe pilote ; l'IA interne exécute et rapporte avec preuves.

### Structure d'un prompt
Chaque prompt contient :
- **Contexte** : état connu (master/PR/branche, dettes, résultats précédents).
- **Cible** : périmètre précis (fichiers/lot/règle).
- **EXÉCUTION IMMÉDIATE (E1..En)** : étapes ordonnées, exécutables.
- **Preuves attendues (L50/R9)** : commandes, résultats, diffs, URLs PR, hashes.
- **Enchaînement** : ce qui suit après réception du rapport.

### Règles
- **Un prompt = une priorité ou un sous-lot** (découpage strict). Si un lot est trop gros/risqué, le découper (2c-1, 2c-1b, 2c-2...).
- **Checks bloquants / échec** : si un check bloquant échoue, rapporter le log brut et **STOP** (pas de merge).
- **Flux par lot** : branche depuis `master` à jour → modifications ciblées → `tsc --noEmit` après chaque fichier (ou cluster) → tests ciblés → commit → push → PR vers `master` → checks verts → merge (merge commit) uniquement sur GO/politique définie.
- **Enchaînement automatique** : dès réception du rapport, l'IA externe émet le prompt suivant sans attendre le coordinateur.
- **Réserve L59/§0** : mention unique en début de session, non répétée.
- **Preuves brutes obligatoires** : chemins, commandes exactes, résultats, `git log --oneline -3`, URL PR, hash merge.
- **Pas d'invention** : si incertain, marquer `à vérifier`. Ne pas présenter un résultat non prouvé comme validé.
- **Pas de destruction** : ne pas écraser/revenir sur un travail validé sans demande explicite.

### Exemple de prompt type (court)

```text
V8-CI-LINT-LOT2C1 — no-explicit-any sous-lot 2c-1 (sync/scripts)

Contexte : master=<hash>, PR précédente mergée, any_global=<N>.
Cible : fichiers listés + comptage eslint no-explicit-any.

EXÉCUTION IMMÉDIATE :
E1. git checkout master && git pull && git checkout -B fix/ci-lint-lot2c1
E2. Corriger fichier par fichier (unknown + narrowing / type explicite).
E3. Après CHAQUE fichier : npx tsc --noEmit --pretty false (exit 0).
E4. Vérifications : tsc OK ; eslint fichiers touchés (any=0) ; tests ciblés.
E5. Commit + push + PR (base master).
E6. Rapport.

Preuves attendues (L50/R9) : diff, comptage avant/après, commandes+résultats, URL PR.
```

## 3. Passation (contenu minimal à transmettre)

À chaque reprise/fin de lot, transmettre :
- `master` (hash) et branche active.
- PR ouverte / dernier merge.
- Dettes/lot en cours (ID dette + statut).
- Commandes de preuve exécutées + résultat.
- Prochaine étape exacte (prompt prêt).

## 4. Historique passations

### Session 2026-12-19 — bilan (master eb84d1a)

- **Mode:** prompts d'exécution directs enchaînés (IA externe pilote, IA interne exécute), preuves L50/R9, PR+checks+merge.
- **Chantiers clos:**
  - CI/lint repo-wide: lots 0/1/2a/2b/2c/3/final + lint bloquant rétabli (PRs #293-#297, merge 784b74e). `format:check` laissé non bloquant (dette repo-wide hors scope).
  - UI hydratation flake: root cause (admin auth gate) + mitigation Playwright readiness `waitForAdminReady` (PR #298, d88d2e0).
  - CDC runtime proofs HTTP (10/11 artefacts régénérés) + traceability `cdc1Text` fix (PRs #310/#313-#317, a885843) ; décision A6 CDC file-only (dq).
  - M3: test route place-optimize (PR #320), preuve HTTP E2/E3 rules (PR #321), R18 file-only (dr, PR #324). LOT C UI: login OK mais clic UI non capturé (projet non éligible / `requirements_review`, bloc MGF non rendu) — dette requalifiée (preuve HTTP endpoint suffisante).
  - RAG/Pont A1: endpoint admin-only `POST /api/rag/pont` dryRun prouvé (200) + `enableDb` refusé web (409) (PRs #325/#326).
  - Chantier 4: décisions (ds) autoroute Freerouting externe supporté / kicad-cli référent D1 / MVP exports / IPC GUI hybride; test fab-engine fixtures/mocks (PRs #327-#329).
- **Dettes résolues:** D-CI-LINT-REPO-WIDE, D-UI-HYDRATATION-FLAKE, D-CDC-TRACEABILITY-CDC1TEXT-VIDE, D-MGF-PLACE-OPTIMIZE-NO-ROUTE-TEST, D-MGF-E2-RULES-NON-PROUVE, D-MGF-E3-RULES-NON-PROUVE, D-PCB-AUTOROUTER-ABSENT (requalif), D-KCT-DRC-DOUBLE-ENGINE (décision), D-FAB-TEST-DYNAMIQUE.
- **Dettes actives restantes (notables):** D-CDC-CONSTRAINTS-NON-PROUVE (partiel, `constraintsDependencies` null), D-UI-VALIDER-EMPLACEMENT-NON-PROUVE (HTTP OK/clic UI non capturé sur projet éligible), D-MGF-RAG-TOPOLOGIQUE-REPORTE (Basse), D-MGF-CONSENSUS-COUT-LLM (Moyenne), D-RAG-PONT-NON-EMIS + D-RAG-PONT-SCRIPTS-NON-PROUVE (partiels; Neon P1001 hors portée), D-KCT-CHECK-NON-E2E-LOCAL, D-DESIGN-LLM-FLAKY.
- **Prochaines priorités proposées:** preuve runtime Chantier 4 sur projet sain (KiCad+Freerouting) ; E2E check-kct si kct+DB test dispo ; investiguer CDC constraints null / preuve UI validate sur projet éligible ; Neon distant hors portée.

### Clôture finale (master 0d6055b)

- **CDC constraints (clos côté observabilité):** cause racine confirmée (exception LLM `callGroq` avalée par catch route) ; correctif `constraintsDependenciesError` exposé (PR #331, `1d56aa1`) ; dette requalifiée (PR #332, `6a822e5`). Reste partiel: pas de preuve artefact constraints valide sur run LLM réussi.
- **M4 preuve runtime FAB:** `POST /api/pcb/fab` sur `cmxcgfelq00002ofc4sty18if` => HTTP 200 `ok:true` (175s), `kicadCli=true`, `freeroutingJar=true`, export KiCad réel (gerbers+drill), artefacts `gerber1.zip`/BOM/CPL/DRC report générés. Freerouting exécuté mais SES sans pistes (0 unrouted/0 violations) => `routing.status=error` (rapporté honnêtement, non bloquant export). Preuve PR #333 (`0d6055b`).
- **Dettes session (état final):** résolues/requalifiées — D-CI-LINT-REPO-WIDE, D-UI-HYDRATATION-FLAKE, D-CDC-TRACEABILITY-CDC1TEXT-VIDE, D-MGF-PLACE-OPTIMIZE-NO-ROUTE-TEST, D-MGF-E2/E3-RULES-NON-PROUVE, D-PCB-AUTOROUTER-ABSENT, D-KCT-DRC-DOUBLE-ENGINE, D-FAB-TEST-DYNAMIQUE. Partiels/actifs notables — D-CDC-CONSTRAINTS-NON-PROUVE (cause+observabilité, artefact non prouvé sur run réussi), D-UI-VALIDER-EMPLACEMENT-NON-PROUVE (HTTP OK, UI non capturée), D-MGF-RAG-TOPOLOGIQUE-REPORTE, D-MGF-CONSENSUS-COUT-LLM, D-RAG-PONT-NON-EMIS/SCRIPTS-NON-PROUVE (A1 dryRun prouvé; Neon P1001 hors portée), D-KCT-CHECK-NON-E2E-LOCAL (kct absent), D-DESIGN-LLM-FLAKY.
- **Prochaines priorités:** (1) rerun CDC constraints sur run LLM sain pour preuve artefact valide (optionnel, coût LLM) ; (2) preuve UI Valider emplacement sur projet CDC+composants validés ; (3) E2E check-kct quand kct+DB test dispo ; (4) arbitrage D-MGF-CONSENSUS-COUT-LLM / RAG topo ; (5) Neon distant hors portée.


### Cloture finale (suite, master a3603d0)

- **CDC constraints preuve runtime (clos):** rerun analyze HTTP sur `cmx9ieclu002oucfcdsa8p74r` (run LLM sain) => 200, 64801ms, `constraintsDependencies` non-null, `constraintsDependenciesError=null`, `constraints.json` regeneré (439B, `validation_status=incomplete`, 0 contraintes/0 deps = resultat honnete). PR #335 (`8d44427`). `D-CDC-CONSTRAINTS-NON-PROUVE` Resolu.
- **LOT C final probe UI:** Playwright probe 3 projets (localhost:3012) — aucun projet éligible `cdcValidated && allComponentsValidated` avec bloc MGF rendu (`cmxar9` a composants mais generation/validation non faite, action LLM/side effect interdite). Clic `workflow-validate-placement-btn` non capturé. Preuves PR #336 (`8bd02ca`). `D-UI-VALIDER-EMPLACEMENT-NON-PROUVE` reste Active (preuve HTTP endpoint suffisante).
- **D-MGF-CONSENSUS-COUT-LLM (arbitrage + résolution):** audit C.7 = 3 appels LLM/composant + relance (pas de flag, pas de preuve gain mesuré). Décision coordinateur B/C hybride. Implémentation PR #337 (`cade454`): `PARTIVA_MGF_CONSENSUS_MODE=off|single|full`, défaut `single`; helper `resolveMgfConsensusMode()` + gating C.7 + log mode; tests 8/8. Dette close PR #338 (`a3603d0`).
- **D-MGF-RAG-TOPOLOGIQUE-REPORTE (arbitrage):** audit read-only — aucun corpus de paires placement initial->optimisé, aucun module `board-ir`, pas de pipeline d'enrichissement rag_spec placement; condition dette inchangée ("corpus constitue apres C.2, puis sous-etape C.1"). Décision: **Option A — garder reporté** (pas d'implémentation sans corpus). Dette reste Active/Reportée (Basse).
- **Dettes actives restantes (notables):** D-UI-VALIDER-EMPLACEMENT-NON-PROUVE (HTTP OK, UI non capturable sans projet éligible), D-RAG-PONT-NON-EMIS + D-RAG-PONT-SCRIPTS-NON-PROUVE (A1 dryRun prouvé; enableDb web refusé; Neon P1001 hors portée), D-KCT-CHECK-NON-E2E-LOCAL (kct/DB test absents), D-MGF-RAG-TOPOLOGIQUE-REPORTE (corpus absent), D-DESIGN-LLM-FLAKY.
- **Clôture:** session 2026-12-19 terminée. Pas de replay workflow complet (coût LLM/effets de bord).
