# MGF-FILE-ONLY-CLARIFICATION — Rapport (docs only)

Date: 2026-12-16
Branche: `master`

## Objet

Clarifier et clore `D-MGF-E2-RULES-FILE-ONLY` + `D-MGF-E3-RULES-FILE-ONLY` (règles en JSON/fichier/mémoire par décision A6, pas par oubli).

## Décision (arbitrage coordinateur, actée)

- A6 non validé => pas de table Prisma dédiée.
- Le stockage file-only/volée/mémoire pour E.2/E.3 est une conséquence de la décision A6, pas un oubli.
- Réouverture uniquement si A6 est validé et qu'une persistance Prisma dédiée est explicitement demandée.

## Dettes

| Dette | Avant | Après | Preuve |
|---|---|---|---|
| `D-MGF-E2-RULES-FILE-ONLY` (Basse) | Active | **Close** (2026-12-16, clarification A6) | `src/app/api/pcb/flux/place-component/route.ts`, preuve MGF-PHASE-E2 |
| `D-MGF-E3-RULES-FILE-ONLY` (Basse) | Active | **Close** (2026-12-16, clarification A6) | `src/lib/pcb/quality-rules.ts`, `src/app/api/pcb/flux/place-component/route.ts` |

## Fichiers modifiés

- `docs/etat/DETTES.md`
- `docs/etat/ETAT_COURANT.md`
- `docs/sessions/preuves/2026-12-15/MGF-FILE-ONLY-CLARIFICATION/RAPPORT.md`

## Verdict

**PASS (docs only).** 2 dettes closes, aucun code métier modifié.