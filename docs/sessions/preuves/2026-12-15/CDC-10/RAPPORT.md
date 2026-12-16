# CDC-10 — Boucle de réparation (E.1-CDC-i) — Rapport

Date: 2026-12-16
Projet preuve: `cmxcgfelq00002ofc4sty18if`

## C10-1 — Module

- `src/lib/cdc/spec-repair.ts`
- `buildSpecRepair(input)` déterministe (pas LLM), additif.
- Entrées: `SpecificationVerification` (CDC-9) + spec + cdcText + ragHitsCount (+ projectId).
- Sorties: `RepairProposal` (`proposals`, `globalRepairable`, `unknowns`, `validation_status`, `generatedAt`, `projectId`, `inputHash`, `source`).
- Comportement:
  - CDC-9 absent => `incomplete`, `globalRepairable:false`, unknown explicite.
  - CDC-9 `globalOk:true` => `valid`, `globalRepairable:false`, `proposals:[]`.
  - CDC-9 `globalOk:false` => propositions par check en échec (`checkId/field/currentValue/proposedValue/reason/source/severity`).
  - SPEC1 vide => `incomplete`, `globalRepairable:false`, unknowns explicites (pas de réparation auto sans SPEC1) ; propositions de checks conservées comme guidance.

## C10-2 — Tests

- `src/lib/cdc/spec-repair.test.ts` — **5 tests PASS**.
  - globalOk true => rien à réparer
  - globalOk false + check en échec => proposition
  - SPEC1 vide => incomplete + unknown explicite (globalRepairable false)
  - proposition porte source/severity/champ
  - verification absente => incomplete + unknown

Commande:
- `.\node_modules\.bin\vitest.cmd run src/lib/cdc/spec-repair.test.ts` => 1 file / 5 tests PASS.

## C10-3 — Intégration

- `src/app/api/pcb/analyze/route.ts`
  - import `buildSpecRepair`
  - bloc CDC-10 après CDC-9 (additif, non bloquant, try/catch)
  - persistance `data/pcb-cdc/<projectId>/spec-repair.json`
  - réponse JSON expose `specRepair`

## C10-4 — Preuve runtime (script direct, no-write state)

Artefacts réels chargés depuis `data/pcb-cdc/cmxcgfelq00002ofc4sty18if`:
- requirements-structure.json, semantic-ir.json, functional-ir.json, feasibility.json, parameters.json, constraints.json présents.
- `spec-verification.json` absent en data dir => recomputé direct (mêmes entrées CDC-9, SPEC1 vide/CDC1 absent local) ; source notée dans runtime.json.

Résultat (brut):
- `validation_status`: `incomplete`
- `globalOk` (CDC-9): `false`
- `globalRepairable`: `false`
- `proposals`: `2`
- `unknowns`: `["SPEC1 absent ou vide: réparation automatique impossible (fournir SPEC1/CDC1).", "Aucune proposition automatique applicable sans SPEC1."]`

Preuve: `docs/sessions/preuves/2026-12-15/CDC-10/runtime.json`.

## C10-5 — Non-régression / typecheck

- `vitest run src/lib/cdc` => **9 files / 46 tests PASS**.
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 784 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## C10-6 — Docs

- `DETTES.md`: ajout `D-CDC-SPEC-REPAIR-NON-PROUVE` (Moyenne), `D-CDC-SPEC-REPAIR-FILE-ONLY` (Basse).
- `ROADMAP_EVOLUTION.md`: section CDC-10 mise à jour (implémenté).
- `ETAT_COURANT.md`: note CDC-10 code.

## Verdict

**PASS** (code + tests + intégration + preuve runtime + non-régression + typecheck). Proof UI/HTTP CDC1 réel non faite (dette tracée).

## Anomalies / limites

- Pas de preuve HTTP/UI CDC1 réel (SPEC1 vide local) => `D-CDC-SPEC-REPAIR-NON-PROUVE` Active.
- Persistance file-only (A6 non validé) => `D-CDC-SPEC-REPAIR-FILE-ONLY` Active.
- Les propositions sont déterministes/guidage (pas de valeur auto-proposée inventée) ; `proposedValue` reste `null` quand l’info manque.
- Aucune mutation de state placement ; aucun endpoint/table Prisma ajouté.