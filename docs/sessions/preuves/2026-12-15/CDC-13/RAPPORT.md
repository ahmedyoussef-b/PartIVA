# CDC-13 — Traçabilité CDC1↔CDC2↔SPEC1 (E.1-CDC-l) — Rapport

Date: 2026-12-16
Projet preuve: `cmxcgfelq00002ofc4sty18if`

**Note : CDC-13 est le dernier lot du plan CDC (CDC-1 à CDC-13). Chantier CDC clos (spec+code+tests+preuves locales).**

## C13-1 — Module

- `src/lib/cdc/traceability.ts`
- `buildTraceabilityMatrix(input)` déterministe (pas LLM), additif.
- Entrées: CDC1 + CDC2 + SPEC1 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + CompiledSpecification (CDC-11) + ClarificationQuestions (CDC-12) + ragHitsCount.
- Sorties: `TraceabilityMatrix` (`entries`, `coverage`, `gaps`, `unknowns`, `validation_status`, `generatedAt`, `projectId`, `inputHash`, `source`).
- Règles:
  - Pour chaque élément SPEC1, recherche source CDC2 puis CDC1 (heuristique déterministe token/valeur/nombre avec borne).
  - `coverage` = % éléments SPEC1 tracés complètement (CDC2+CDC1).
  - `gaps` = éléments sans source complète.
  - Early return si CDC1/CDC2/SPEC1 vides => `incomplete` + unknowns explicites.

## C13-2 — Tests

- `src/lib/cdc/traceability.test.ts` — **5 tests PASS**.
  - traçabilité complète (CDC1/CDC2/SPEC1 alignés) => coverage 100% + chaîne CDC1/CDC2/SPEC1.*
  - traçabilité partielle => gaps + coverage < 100%
  - CDC1 vide => incomplete + unknown explicite
  - CDC2 vide => incomplete + unknown explicite
  - SPEC1 vide => incomplete + unknown explicite

Commande:
- `.\node_modules\.bin\vitest.cmd run src/lib/cdc/traceability.test.ts` => 1 file / 5 tests PASS.

## C13-3 — Intégration

- `src/app/api/pcb/analyze/route.ts`
  - import `buildTraceabilityMatrix`
  - bloc CDC-13 après CDC-12 (additif, non bloquant, try/catch)
  - persistance `data/pcb-cdc/<projectId>/traceability.json`
  - réponse JSON expose `traceabilityMatrix`
  - `cdc1Text` passé vide (CDC1 non disponible dans ce pipeline) — unknown explicite en runtime.

## C13-4 — Preuve runtime (script direct, no-write state)

Artefacts réels chargés depuis `data/pcb-cdc/cmxcgfelq00002ofc4sty18if`:
- requirements-structure.json, semantic-ir.json, functional-ir.json, feasibility.json, parameters.json, constraints.json présents.
- verification/repair/compilation/clarification absents en data dir => recomputés direct (mêmes entrées, SPEC1 vide/CDC1 absent local) ; sources notées dans runtime.json.

Résultat (brut):
- `validation_status`: `incomplete`
- `coverage`: `0`
- `entries`: `0`
- `gaps`: `["SPEC1"]`
- `unknowns`: `["CDC1 absent ou vide: traçabilité CDC2→CDC1 non évaluable.","CDC2 absent ou vide: traçabilité SPEC1→CDC2 non évaluable.","SPEC1 absent ou vide: traçabilité SPEC1→CDC2/CDC1 non évaluable."]`

Preuve: `docs/sessions/preuves/2026-12-15/CDC-13/runtime.json`.

## C13-5 — Non-régression / typecheck

- `vitest run src/lib/cdc` => **12 files / 62 tests PASS**.
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 784 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## Correction mineure (transparence)

- Ajustement heuristique numérique (borne alphanum) pour éviter faux positif sur token `CDC2` lors du matching nombre ; test CDC-13 relancé (5/5 PASS) + typecheck EXIT 0.

## C13-6 — Docs

- `DETTES.md`: ajout `D-CDC-TRACEABILITY-NON-PROUVE` (Moyenne), `D-CDC-TRACEABILITY-FILE-ONLY` (Basse).
- `ROADMAP_EVOLUTION.md`: section CDC-13 mise à jour (implémenté) + chantier CDC clos.
- `ETAT_COURANT.md`: note CDC-13 code + clôture chantier CDC.

## Verdict

**PASS** (code + tests + intégration + preuve runtime + non-régression + typecheck). Proof UI/HTTP CDC1 réel non faite (dette tracée).

## Anomalies / limites

- Pas de preuve HTTP/UI CDC1 réel (CDC1/CDC2/SPEC1 vides local) => `D-CDC-TRACEABILITY-NON-PROUVE` Active.
- Persistance file-only (A6 non validé) => `D-CDC-TRACEABILITY-FILE-ONLY` Active.
- CDC1 non disponible dans le pipeline `analyze/route.ts` (passé vide) => traçabilité CDC2→CDC1 marquée unknown en runtime réel actuel (honnête).
- Heuristique déterministe token/valeur/nombre (pas LLM) ; faux positifs/négatifs possibles, unknowns explicites.
- Aucune mutation de state placement ; aucun endpoint/table Prisma ajouté.