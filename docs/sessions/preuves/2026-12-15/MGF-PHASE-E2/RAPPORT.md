# MGF Phase E.2 - Règles d'assemblage (code + tests)

Date: 2026-12-16
HEAD avant lot: a5c5e16 fix(next): resolve dynamic slug conflict (id vs projectId) - move net-proposals under [projectId]
Projet référence: cmxcgfelq00002ofc4sty18if

## E2-1 - Module `src/lib/pcb/assembly-rules.ts`
- Types: `AssemblyRuleResult` (rule, ok, severity, message, details, needs_review), `AssemblyEvaluation` (results, globalOk, unknowns).
- 6 fonctions: `checkCourtyard`, `checkBoardClearance`, `checkOrientation`, `checkTHT`, `checkTombstoning`, `checkViaInPad`.
- Agrégation: `evaluateAssemblyRules(state, design?)`.
- Comportement no-invention: règles dépendant de géométrie absente (courtyard/pads/vias/orientation 3D) => `needs_review=true` + `basis` explicite; pas de valeur inventée.

## E2-2 - Tests `src/lib/pcb/assembly-rules.test.ts`
Commande:
`.\node_modules\.bin\vitest.cmd run src/lib/pcb/assembly-rules.test.ts --reporter=verbose`
Résultat: **13/13 PASS** (6 règles x 2 cas + agrégation).

## E2-3 - Intégration `place-component/route.ts`
- Import `evaluateAssemblyRules` ajouté.
- Évaluation best-effort après placement/cascade: `assemblyRules = state ? evaluateAssemblyRules(state, design) : null` (try/catch non bloquant).
- Réponse JSON expose `assemblyRules` (additif).

## E2-4 - Preuve runtime (script direct, état réel)
Commande:
`.\node_modules\.bin\tsx.cmd docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/_runtime_eval.mjs` (sortie => `runtime.json`)
État lu: `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` (après B4, U1 à 35,30.5).
Résultat brut (`runtime.json`):
- `courtyard_ipc7351_level_b`: ok=true, warning, needs_review=true, collisions=[], basis proxy centre-centre (géométrie courtyard absente).
- `clearance_bord`: ok=false, error, needs_review=true, violation J1 centre-bord 3.0mm < 3.175mm (125 mil), unknownRefs [U1,R1,R2,R3,C1,C2,D1] car script sans design/footprints.
- `orientation_coherente`: ok=true, 8 composants 0/90/180/270°.
- `tht_perpendiculaire_bord`: ok=true, warning, needs_review=true, 1 connecteur détecté, heuristique bord.
- `tombstoning_pads_symetriques`: ok=false, warning, needs_review=true, 5 passifs 2 pads (R1,R2,R3,C1,C2), géométrie pads absente.
- `via_in_pad_interdit`: ok=false, warning, needs_review=true, aucune donnée via/pad.
- globalOk=false, unknowns=[courtyard, clearance_bord, tht, tombstoning, via_in_pad].

Note: preuve par script direct (autorisé par prompt). Pas d'appel HTTP/UI supplémentaire; l'intégration route est couverte par code+typecheck.

## E2-5 - Non-régression + typecheck
- `.\node_modules\.bin\vitest.cmd run src/lib/pcb src/lib/cdc --reporter=dot` => **61 fichiers PASS / 593 tests PASS, EXIT 0**.
- `npm run typecheck` => **EXIT 0**.

## Correctif minimal connexe (divulgué)
- `src/app/admin/pcb/[projectId]/net-proposals/diagnostics/page.tsx`: remplacement `id` -> `projectId` (2 occurrences) pour corriger erreur TS2304 introduite par Lot A (déplacement slug) qui bloquait typecheck. Aucun changement fonctionnel métier.

## E2-6 - Docs/dettes
- `docs/etat/DETTES.md`: ajout `D-MGF-E2-RULES-NON-PROUVE` (Moyenne), `D-MGF-E2-RULES-FILE-ONLY` (Basse). `D-MGF-DECOUPLING-DISTANCE` non clôturée.
- `docs/roadmap/ROADMAP_EVOLUTION.md`: ligne E.2 mise à jour + section "MGF Phase E.2 - Règles d'assemblage (2026-12-16)".
- `docs/etat/ETAT_COURANT.md`: note MGF E.2 + prochaine étape MGF E.3 / C3 UI manuelle.

## Verdict par règle (E.2)
| Règle | Implémentée | Test | Runtime (script) | Verdict |
|---|---|---|---|---|
| Courtyard IPC-7351 Level B 0.25mm | Oui (proxy centre-centre) | PASS | needs_review (géométrie absente) | VERT (limité/proxy) |
| Clearance bord 125/25/10 mil | Oui (centre-bord) | PASS | violation J1 détectée + needs_review | VERT (détection effective) |
| Orientation 0/90/180° | Oui (0/90/180/270 normalisé) | PASS | OK 8/8 | VERT |
| THT perpendiculaire | Oui (heuristique connecteur bord) | PASS | needs_review | VERT (limité/heuristique) |
| Tombstoning pads symétriques | Oui (détection passifs + needs_review) | PASS | needs_review (5 passifs) | VERT (limité/no-geometry) |
| Via-in-pad interdit | Oui (needs_review sans données via/pad) | PASS | needs_review | VERT (limité/no-geometry) |

## Verdict global
**VERT AVEC RÉSERVES**: 6 règles implémentées + 13 tests PASS + intégration route + preuve runtime script + 593 tests PCB/CDC PASS + typecheck EXIT 0. Réserves: pas de géométrie courtyard/pads/vias (règles proxy/needs_review), pas de preuve UI/canvas HTTP, C3 non vérifiable.

## Ce que je ne fais pas
- Pas de nouvelle route Prisma/table.
- Pas de clôture de `D-MGF-DECOUPLING-DISTANCE`.
- Pas de validation UI/canvas.
- Pas de duplication searchRag.
- A1-A7 non présentés comme validés.
