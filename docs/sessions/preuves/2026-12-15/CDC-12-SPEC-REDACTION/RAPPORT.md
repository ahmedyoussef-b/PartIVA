# CDC-12-SPEC-REDACTION — Rapport (docs only)

Date: 2026-12-16

## Objet

Rédiger la spec CDC-12 (Système de clarification, E.1-CDC-k).

## C12-1 — Spec rédigée

`docs/roadmap/ROADMAP_EVOLUTION.md` — section ajoutée:
- **CDC Intelligence Engine — CDC-12 (2026-12-16)** (spec rédigée, lot code à émettre)
- Objet: Système de clarification (E.1-CDC-k) — générer des questions de clarification quand des ambiguïtés/unknowns sont détectés dans CDC2/SPEC1.
- Entrées: CDC2 + SPEC1 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + CompiledSpecification (CDC-11) + RAG.
- Sorties: `ClarificationQuestions` (`questions`, `globalBlocking`, `unknowns`, `validation_status`) — questions: id, target (champ CDC2/SPEC1), question, options, blocking (oui/non), source.
- Fichier: `src/lib/cdc/clarification.ts` + test.
- Intégration: `analyze/route.ts` (après CDC-11), additif, non bloquant.
- Persistance: `data/pcb-cdc/<projectId>/clarification.json` (file-only).
- Dettes attendues: `D-CDC-CLARIFICATION-NON-PROUVE` (Moyenne), `D-CDC-CLARIFICATION-FILE-ONLY` (Basse).

## C12-2 — ETAT_COURANT

- Note ajoutée: spec CDC-12 rédigée, prochain lot code = CDC-12.

## Verdict

**PASS (docs only).** Spec rédigée. Aucun code métier.
