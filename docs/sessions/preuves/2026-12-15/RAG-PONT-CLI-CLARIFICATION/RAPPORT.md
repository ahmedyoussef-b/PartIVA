# RAG-PONT-CLI-CLARIFICATION — Rapport

Date: 2026-12-17
Type: docs-only (aucun code métier)

## Objet

Clarifier et clore `D-RAG-PONT-CLI-NON-PROUVE` (Basse).

## CLC-1 — DETTES.md

- `D-RAG-PONT-CLI-NON-PROUVE` (Basse) → **Close (2026-12-17, clarification décision)**.
- Justification: CLI `scripts/rag/pont-run.ts` sqlite-only par décision (dev local, `src/lib/prisma-local.ts` / better-sqlite3). Postgres couvert par `prisma migrate deploy` (commit `2ccd2f2`, apply local `partiva_test`, 6 tables vérifiées) + Prisma client web. Pas un oubli.
- Réouverture: seulement si un CLI postgres est explicitement demandé.

## CLC-2 — ETAT_COURANT.md

- Note ajoutée: clôture `D-RAG-PONT-CLI-NON-PROUVE` par clarification (CLI sqlite-only, postgres via migrate deploy/client web).

## CLC-3 — Commit

- Voir preuve git ci-dessous.

## Verdict

**PASS** (docs-only). Dette close par clarification, pas par oubli. Aucune modification code/Prisma/endpoint. `UI-PILOT-TAURI-CDC1/` laissé untracked (preuves UI en cours).
