# MGF-AXES-6-8-9 - ragHitsCount, itération 0, badge dégradé

Date: 2026-12-16
HEAD avant lot: 069b6a6 docs(preuves): MGF axes 6-10 clarification (5 ambiguïtés)

## Périmètre
- Axes implémentés: 6, 8, 9.
- Axes reportés (bloqués): 7 (bouton "Valider emplacement" déjà actif / comportement ambigu), 10 (réétalonnage congestion sans valeurs cibles).

## A6-1 — ragHitsCount (pattern CDC count)
- `src/lib/pcb/placement-state.ts`: `PlacementState.ragHitsCount?: number` ajouté.
- `src/app/api/pcb/flux/place-component/route.ts`: `state.ragHitsCount = mappedRagHits.length;` avant sauvegarde.
- `refreshPlacementState` préserve `ragHitsCount`.
- Test: `placement-state.test.ts` "Axe 6/8: refreshPlacementState preserve iteration0 et ragHitsCount" PASS.

## A8-1 — itération 0
- `src/lib/pcb/placement-state.ts`: `iteration0?: {at, source:'design1', components:[{ref,x,y,rotation}]}` ajouté.
- `buildPlacementState` initialise iteration0 depuis positions DESIGN1.
- `refreshPlacementState` préserve iteration0 existant (backfill via fresh si absent).
- Tests: "Axe 8: buildPlacementState persiste iteration0..." + préservation refresh PASS.

## A9-1 — badge mode dégradé
- `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx`:
  - état `lastPlacementFallback`
  - calcul `placedArr.some(p => p?.source === 'fallback')`
  - badge `data-testid="workflow-placement-degraded-badge"` affiché conditionnellement: "Mode dégradé: placement déterministe (fallback LLM)."
- Pas de test UI automatisé (pas de harness UI dédié dans ce lot); typecheck EXIT 0.

## Preuve runtime (script direct, état réel cmxcgfelq00002ofc4sty18if)
`docs/sessions/preuves/2026-12-15/MGF-AXES-6-8-9/runtime.json`
- beforeHasIteration0=false, beforeHasRagHitsCount=false (état existant avant backfill)
- refreshedHasIteration0=true
- iteration0: source=design1, count=8, first={ref:U1,x:20,y:20,rotation:0}
- refreshedRagHitsCount=null (pas de valeur historique; sera renseigné par route au prochain placement)
- designLoaded=true

## Non-régression / typecheck
- `vitest run src/lib/pcb/placement-state.test.ts --reporter=verbose` => **12/12 PASS**.
- `vitest run src/lib/pcb src/lib/cdc --reporter=dot` => **62 files / 610 tests PASS**.
- `npm run typecheck` => **EXIT 0**.

## Dettes
- `D-MGF-RAGHITS-NON-PERSISTE` (Moyenne): partiellement résolu (mécanisme livré; manque preuve runtime RAG>0).
- `D-MGF-ITERATION0-NON-PERSISTEE` (Moyenne): partiellement résolu (mécanisme/backfill livré; manque preuve persistence sur état réel sauvegardé après init).
- `D-UI-BADGE-DEGRADE-ABSENT` (Basse): partiellement résolu (badge UI ajouté; manque preuve UI).
- `D-UI-VALIDER-EMPLACEMENT-AMBIGU` (Basse): active/reportée (axe 7).
- `D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE` (Basse): active/reportée (axe 10).

## Verdict
**VERT AVEC RÉSERVES** (mécanismes 6/8/9 livrés + tests/typecheck/non-régression OK; preuves runtime/UI partielles; axes 7/10 reportés).

## Ce que je ne fais pas
- Pas d'implémentation axes 7/10.
- Pas de nouvelle route/table Prisma.
- Pas de preuve UI navigateur.
- Pas de duplication searchRag.
- A1-A7 non présentés comme validés.
