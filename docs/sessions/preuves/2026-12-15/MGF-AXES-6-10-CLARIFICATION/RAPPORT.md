# MGF Axes 6-10 - Clarification (read-only)

Date: 2026-12-16
Objectif: lever 5 ambiguïtés avant tout prompt code (charte §9).

## Q6 — ragHits persistés au run initial MGF

Preuves code:
- `src/lib/cdc/feasibility.ts:30/116/161/174/179/183/211` persiste `ragHitsCount?: number` (meta) dans l'objet retourné; `0` en early return / guard lock.
- `src/lib/cdc/parameters.ts:37/145/191/209/213/221/248` même pattern.
- `src/lib/cdc/constraints.ts:43/141/192/212/216/224/251` même pattern.
- `src/app/api/pcb/flux/place-component/route.ts:74-85,127` calcule `ragHits` via `searchRag('rag_spec',...)` puis passe `mappedRagHits` au prompt; **ne persiste pas `ragHitsCount` dans placement-state**.
- `src/app/api/pcb/flux/place-optimize/route.ts` calcule aussi `ragHits`/`mappedRagHits` et les inclut dans réponses/prompts/logs; pas de persistance placement-state.

Réponse factuelle:
- Pattern CDC = **`ragHitsCount` (nombre) persisté dans l'artefact JSON**; les hits eux-mêmes ne sont pas persistés comme liste complète (seul le count est dans meta/objet). Le prompt reçoit des hits mappés, mais la persistance CDC est le count.
- MGF place-component/place-optimize n'ont actuellement **aucun `ragHitsCount` persisté** dans `placement-state.json`.

Proposition minimale (à valider): ajouter `ragHitsCount` (et éventuellement `ragQuery`/`ragCollection`) dans l'état/record de placement, pas la liste complète des contenus.

## Q7 — Bouton "Valider emplacement"

Preuves code:
- `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx:199-244` `placeComponents()` POST `/api/pcb/flux/place-component` body `{projectId,...opts}`; met à jour `placementState` depuis `json.state`; `handleValidatePlacement()` appelle `placeComponents({})`.
- `:485-510` carte "Valider emplacement" visible si CDC validé + allComponentsValidated; bouton `data-testid="workflow-mgf-btn"` désactivé seulement si `mgfBusy || appliedRunId !== null`; onClick = `handleValidatePlacement`.
- `:518` "Placer tout" appelle `placeComponents({ all: true })`.
- `:539-547` "Re-optimiser {ref}" appelle `placeComponents({ ref })`.
- `:354-358` "Placer sur le board" (autre action) appelle POST `/api/pcb/place/batch`.

Réponse factuelle:
- Le bouton "Valider emplacement" **existe déjà et est actif** (pas disabled par défaut). Il déclenche 1 placement via `/api/pcb/flux/place-component` (pas `/api/pcb/place/batch`).
- "Réactivé" est donc ambigu par rapport au code actuel. Il faut préciser ce qui est attendu (réactiver après `appliedRunId`? changer de route? remettre ancien flux place-optimize?).

## Q8 — Itération 0 persistée

Preuves code:
- `src/lib/pcb/placement-state.ts:112` commentaire "Etat initial : tout le monde en pending aux positions DESIGN1" (`buildPlacementState`).
- Aucune occurrence `iteration0` / `iteration 0` dans `src/lib/pcb/`.
- `placement-state.json` actuel (projet ref) contient: `board, order, currentIndex, components[{ref,x,y,rotation,status,score,rationale}]` — pas de snapshot initial.

Réponse factuelle:
- Aucune structure "itération 0" n'existe.
- Contenu minimal plausible (à valider): snapshot des positions initiales DESIGN1 avant premier placement (`{ at, source:'design1', components:[{ref,x,y,rotation}] }`) stocké une seule fois dans `placement-state.json`.

## Q9 — Badge mode dégradé

Preuves code:
- `place-component/route.ts:150-176` retourne `source: 'llm'` ou fallback (`rationale` contient "Placement déterministe de repli (LLM indisponible)"), et `placed[].source`.
- `workflow-steps.tsx` n'affiche ni `source` ni `fallback`/`dégradé` (aucune occurrence).
- Réponse place-component actuelle ne remonte pas de champ global `degraded`; seulement `placed[].source` par composant.

Réponse factuelle:
- Pas de badge UI. Pas de champ global "degraded" côté API (seulement source par composant).
- Emplacement possible à confirmer: carte "Valider emplacement" (sous les boutons / dans la liste composants) condition `placed.some(p=>p.source==='fallback')` ou état dérivé.

## Q10 — Réétalonnage proxy de congestion

Preuves code:
- `src/lib/pcb/placement-verify.ts:221-225,229-230,232-307`:
  - `ROUTABILITY_GRID = 10`
  - `ROUTABILITY_CELL_CAPACITY_MM = 10` ("10 mm de piste cumulee")
  - `ROUTABILITY_DENSITY_THRESHOLD = 0.8`
  - congestion = `(maxDensity / ROUTABILITY_CELL_CAPACITY_MM) / ROUTABILITY_DENSITY_THRESHOLD`
  - warning si densité cellule > seuil; retourne `congestion/totalWirelengthMm/maxDensity/warnings`.
- `DECISIONS.md:1007` confirme "grille 10x10, capacité 10 mm/cellule, rejet 422 si congestion > 0.8".

Réponse factuelle:
- Seuils actuels sont codés en dur (constantes exportées) et alignés avec DECISIONS.md.
- "Réétalonnage" n'est pas spécifié (pas de valeurs cibles). Changer sans cible = invention.

## Recommandation (bloquant spec)
- Axe 6: faisable (petit, pattern CDC clair) si spec = "persister `ragHitsCount` dans placement-state/retour API".
- Axe 7: **ambigu** (bouton déjà actif) -> besoin décision fonctionnelle.
- Axe 8: faisable si structure iteration0 validée.
- Axe 9: faisable si emplacement + condition validés.
- Axe 10: **bloqué sans valeurs cibles** (sinon invention).

Aucune modification de code effectuée.