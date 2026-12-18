# MGF-E3-NOMMAGE-CLARIFICATION — Rapport (docs only)

Date: 2026-12-16
Branche: `master`

## Objet

Clarifier et clore `D-MGF-E3-NOMMAGE-COLLISION-NET` (collision nommage E.3 NET vs MGF).

## Décision (arbitrage coordinateur, actée)

- Convention: **`MGF-E3-*`** pour MGF (qualité/placement), **`E.3-*`** pour NET Intelligence Engine.
- Pas de collision de chemin code (`src/lib/pcb/` vs `src/lib/net/`).
- Réouverture uniquement si nouvelle collision sans préfixe `MGF-`.

## Dette

| Dette | Avant | Après | Preuve |
|---|---|---|---|
| `D-MGF-E3-NOMMAGE-COLLISION-NET` (Basse) | Active | **Close** (2026-12-16) | convention actée |

## Fichiers modifiés

- `docs/etat/DETTES.md`
- `docs/etat/ETAT_COURANT.md`
- `docs/sessions/preuves/2026-12-15/MGF-E3-NOMMAGE-CLARIFICATION/RAPPORT.md`

## Verdict

**PASS (docs only).** 1 dette close, aucun code métier modifié.