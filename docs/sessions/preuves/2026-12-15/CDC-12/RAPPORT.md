# CDC-12 — Système de clarification (E.1-CDC-k) — Rapport

Date: 2026-12-16
Projet preuve: `cmxcgfelq00002ofc4sty18if`

## C12-1 — Module

- `src/lib/cdc/clarification.ts`
- `buildClarificationQuestions(input)` déterministe (pas LLM), additif.
- Entrées: CDC2/SPEC1 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + CompiledSpecification (CDC-11) + ragHitsCount.
- Sorties: `ClarificationQuestions` (`questions`, `globalBlocking`, `unknowns`, `validation_status`, `generatedAt`, `projectId`, `inputHash`, `source`).
- Règles:
  - SPEC1 champs absents/`to_define`/`unknown` => question (bloquante).
  - Checks CDC-9 en échec => question (bloquante si severity error).
  - CDC-10 `globalRepairable:false` avec propositions => question.
  - CDC-11 sections `missing` => question.
  - CDC2/SPEC1 vides => early return `incomplete` + unknown explicite + question bloquante.
- `globalBlocking=true` si au moins une question bloquante.

## C12-2 — Tests

- `src/lib/cdc/clarification.test.ts` — **6 tests PASS**.
  - ambiguïté (to_define/unknown) => question bloquante
  - point absent (valeur vide) => question bloquante
  - contradiction CDC-9 en échec => question
  - globalBlocking false quand seule question non bloquante (CDC2 absent)
  - CDC2/SPEC1 vides => incomplete + unknown + question bloquante
  - propositions CDC-10 non applicables + sections CDC-11 manquantes => questions

Commande:
- `.\node_modules\.bin\vitest.cmd run src/lib/cdc/clarification.test.ts` => 1 file / 6 tests PASS.

## C12-3 — Intégration

- `src/app/api/pcb/analyze/route.ts`
  - import `buildClarificationQuestions`
  - bloc CDC-12 après CDC-11 (additif, non bloquant, try/catch)
  - persistance `data/pcb-cdc/<projectId>/clarification.json`
  - réponse JSON expose `clarificationQuestions`

## C12-4 — Preuve runtime (script direct, no-write state)

Artefacts réels chargés depuis `data/pcb-cdc/cmxcgfelq00002ofc4sty18if`:
- requirements-structure.json, semantic-ir.json, functional-ir.json, feasibility.json, parameters.json, constraints.json présents.
- `spec-verification.json` / `spec-repair.json` / `spec-compilation.json` absents en data dir => recomputés direct (mêmes entrées, SPEC1 vide/CDC1 absent local) ; sources notées dans runtime.json.

Résultat (brut):
- `validation_status`: `incomplete`
- `globalBlocking`: `true`
- `questions`: `1`
- `unknowns`: `["CDC2/SPEC1 absents ou vides: clarification impossible (contexte insuffisant)."]`

Preuve: `docs/sessions/preuves/2026-12-15/CDC-12/runtime.json`.

## C12-5 — Non-régression / typecheck

- `vitest run src/lib/cdc` => **11 files / 57 tests PASS**.
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 784 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## C12-6 — Docs

- `DETTES.md`: ajout `D-CDC-CLARIFICATION-NON-PROUVE` (Moyenne), `D-CDC-CLARIFICATION-FILE-ONLY` (Basse).
- `ROADMAP_EVOLUTION.md`: section CDC-12 mise à jour (implémenté).
- `ETAT_COURANT.md`: note CDC-12 code.

## Verdict

**PASS** (code + tests + intégration + preuve runtime + non-régression + typecheck). Proof UI/HTTP CDC1 réel non faite (dette tracée).

## Anomalies / limites

- Pas de preuve HTTP/UI CDC1 réel (CDC2/SPEC1 vides local) => `D-CDC-CLARIFICATION-NON-PROUVE` Active.
- Persistance file-only (A6 non validé) => `D-CDC-CLARIFICATION-FILE-ONLY` Active.
- Questions déterministes (pas LLM, pas invention) ; options génériques de clarification, pas de valeurs inventées.
- Aucune mutation de state placement ; aucun endpoint/table Prisma ajouté.