# MGF-CONGESTION-RETALONNAGE — Rapport (code + tests)

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`

## Objet

Réétalonnage minimal proxy congestion (Option B, décision coordinateur): `ROUTABILITY_DENSITY_THRESHOLD` 0.8 -> 0.7. Grille 10x10 et capacité 10mm conservées.

## CR-1 — Constantes (avant)

`src/lib/pcb/placement-verify.ts`
- L221 `ROUTABILITY_GRID = 10`
- L223 `ROUTABILITY_CELL_CAPACITY_MM = 10`
- L225 `ROUTABILITY_DENSITY_THRESHOLD = 0.8` (commentaire "80 %")

## CR-2 — Modification

- Seuil 0.8 -> 0.7 (commentaire 70%, mention réétalonnage).
- Commentaire calcul congestion aligné (0.7).
- Grille/capacité inchangées.

## CR-3 — Test

`src/lib/pcb/__tests__/placement-verify.test.ts` (test 23 ajouté):
- densité 7.5mm/10mm = 0.75 (> 0.7) => warning "Congestion elevee"
- densité 6.5mm/10mm = 0.65 (<= 0.7) => pas de warning

Résultat: **23 passed (23)**.

## CR-4 — Preuve runtime (no-write)

Script direct in-memory sur état réel `cmxcgfelq00002ofc4sty18if`:
- constants: `{"ROUTABILITY_GRID":10,"ROUTABILITY_CELL_CAPACITY_MM":10,"ROUTABILITY_DENSITY_THRESHOLD":0.7}`
- routability: `{"congestion":2.305,"totalWirelengthMm":266.75,"maxDensity":16.13,"warnings":["Congestion elevee dans la zone (53, 47)"]}`

Preuve: `docs/sessions/preuves/2026-12-15/MGF-CONGESTION-RETALONNAGE/runtime.json`.

## CR-5 — Non-régression / typecheck

- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 784 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## CR-6 — Dette

- `D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE` -> **Close** (seuil 0.7, grille/capacité conservées).

## Verdict

**PASS**.