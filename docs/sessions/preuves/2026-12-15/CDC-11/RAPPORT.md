# CDC-11 — Specification Compilation (E.1-CDC-j) — Rapport

Date: 2026-12-16
Projet preuve: `cmxcgfelq00002ofc4sty18if`

## C11-1 — Module

- `src/lib/cdc/spec-compilation.ts`
- `buildSpecCompilation(input)` déterministe (pas LLM), additif.
- Entrées: SPEC1 + CDC2 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + ragHitsCount.
- Sorties: `CompiledSpecification` (`sections`, `globalReady`, `unknowns`, `validation_status`, `generatedAt`, `projectId`, `inputHash`, `source`).
- Sections: `electrical`, `functional`, `mechanical`, `constraints`, `parameters`, `verification`, `repair`.
- `globalReady=true` uniquement si sections requises présentes ET `verification.globalOk===true`.
- Early return SPEC1 vide => `incomplete` + unknown explicite.

## C11-2 — Tests

- `src/lib/cdc/spec-compilation.test.ts` — **5 tests PASS**.
  - compilation complète => globalReady true + valid
  - compilation partielle (verification KO) => globalReady false + unknowns
  - SPEC1 vide => incomplete + unknown explicite
  - section manquante (parameters/constraints absents) => globalReady false + sections missing
  - verification/repair intégrés dans les sections

Commande:
- `.\node_modules\.bin\vitest.cmd run src/lib/cdc/spec-compilation.test.ts` => 1 file / 5 tests PASS.

## C11-3 — Intégration

- `src/app/api/pcb/analyze/route.ts`
  - import `buildSpecCompilation`
  - bloc CDC-11 après CDC-10 (additif, non bloquant, try/catch)
  - persistance `data/pcb-cdc/<projectId>/spec-compilation.json`
  - réponse JSON expose `specCompilation`

## C11-4 — Preuve runtime (script direct, no-write state)

Artefacts réels chargés depuis `data/pcb-cdc/cmxcgfelq00002ofc4sty18if`:
- requirements-structure.json, semantic-ir.json, functional-ir.json, feasibility.json, parameters.json, constraints.json présents.
- `spec-verification.json` / `spec-repair.json` absents en data dir => recomputés direct (mêmes entrées, SPEC1 vide/CDC1 absent local) ; sources notées dans runtime.json.

Résultat (brut):
- `validation_status`: `incomplete`
- `globalReady`: `false`
- `sections`: `7`
- `missing`: `["electrical","functional","mechanical","constraints","parameters"]`
- `unknowns`: `["SPEC1 absent ou vide: compilation impossible (sections non évaluables)."]`

Preuve: `docs/sessions/preuves/2026-12-15/CDC-11/runtime.json`.

## C11-5 — Non-régression / typecheck

- `vitest run src/lib/cdc` => **10 files / 51 tests PASS**.
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 784 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## Correction

- Correction typecheck: `FunctionalIR` n'expose pas `subFunctions` au top-level (sous-fonctions portées par `functions[].subFunctions`). Comptage adapté (`subFunctionsCount`) ; test CDC-11 relancé (5/5 PASS) + typecheck EXIT 0.

## C11-6 — Docs

- `DETTES.md`: ajout `D-CDC-SPEC-COMPILATION-NON-PROUVE` (Moyenne), `D-CDC-SPEC-COMPILATION-FILE-ONLY` (Basse).
- `ROADMAP_EVOLUTION.md`: section CDC-11 mise à jour (implémenté).
- `ETAT_COURANT.md`: note CDC-11 code.

## Verdict

**PASS** (code + tests + intégration + preuve runtime + non-régression + typecheck). Proof UI/HTTP CDC1 réel non faite (dette tracée).

## Anomalies / limites

- Pas de preuve HTTP/UI CDC1 réel (SPEC1 vide local) => `D-CDC-SPEC-COMPILATION-NON-PROUVE` Active.
- Persistance file-only (A6 non validé) => `D-CDC-SPEC-COMPILATION-FILE-ONLY` Active.
- Compilation déterministe (agrégation IR), pas d’invention de valeurs ; sections manquantes signalées en unknowns.
- Aucune mutation de state placement ; aucun endpoint/table Prisma ajouté.