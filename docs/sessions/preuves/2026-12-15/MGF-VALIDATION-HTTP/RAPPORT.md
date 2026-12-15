# MGF Validation HTTP - Empilement (reopt U1)

Date: 2026-12-16
Projet: cmxcgfelq00002ofc4sty18if
Branche: master
HEAD (avant Lot A): e8ffef3 feat(cdc): CDC-7 - Constraint & Dependency (E.1-CDC-f)
HEAD (apres Lot A): a5c5e16 fix(next): resolve dynamic slug conflict (id vs projectId) - move net-proposals under [projectId]

## Lot A - Commit slug fix (preuve brute)
- git status --short (avant): 
  - D src/app/admin/pcb/[id]/net-proposals/diagnostics/page.tsx
  - D src/app/admin/pcb/[id]/net-proposals/page.tsx
  - ?? src/app/admin/pcb/[projectId]/net-proposals/
- git commit: a5c5e16 fix(next): resolve dynamic slug conflict (id vs projectId) - move net-proposals under [projectId]
- git show --stat --oneline HEAD:
  - .../net-proposals/diagnostics/page.tsx | 194 ++++++++++-----------
  - .../{[id] => [projectId]}/net-proposals/page.tsx | 6 +-
  - 2 files changed, 100 insertions(+), 100 deletions(-)
- git status --short (apres): vide

## Lot B - Preconditions
- GET /api/health => 200
- GET /admin/pcb/cmxcgfelq00002ofc4sty18if/workflow => 200
- GET /admin/pcb/cmxcgfelq00002ofc4sty18if/net-proposals => 200
- Serveur: Next dev local http://localhost:3100 (.\node_modules\.bin\next.cmd dev -p 3100)
- Auth admin: POST /api/auth/sign-in/email => 200, cookie better-auth.session_token present (expires 12/22/2026 23:56:29, valeur masquee)

## B3 - before.json (etat reel)
Source: data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json copie vers docs/sessions/preuves/2026-12-16/MGF-VALIDATION-HTTP/before.json (2311 B)
Ecart vs attendu prompt:
- attendu prompt: 8 fixed, currentIndex=1, order U1,C2,R1,R2,C1,R3,D1,J1, positions U1(35,27.5) R1(37,26.23) R2(40.81,30.04) C1(43.31,28.77) C2(43.31,23.69) D1(38,22) J1(3,39)
- reel: 8 components status=fixed, currentIndex=1, order identique. Positions identiques pour U1/R1/R2/C1/C2/D1/J1. R3 present a (12,8) status fixed (non liste dans prompt). Aucune divergence bloquante sur les champs verifies.

## B4 - Declenchement HTTP
Route identifiee: POST /api/pcb/flux/place-component (src/app/api/pcb/flux/place-component/route.ts) - accepte {projectId, ref, all}.
Requete: POST http://localhost:3100/api/pcb/flux/place-component body {"projectId":"cmxcgfelq00002ofc4sty18if","ref":"U1"} (preuve: request-b4.json)
Reponse: HTTP 200 (preuve: response-b4.json)
Extrait reponse:
- placed[0]: {ref:"U1", xMm:35, yMm:30.5, rotationDeg:0, score:70, rationale:"Placement deterministe de repli (LLM indisponible) : U1 positionne...", source:"fallback"}
- cascades: []
- dependants dans state: R1/R2/C1/C2 rationales "cascade_revalidated : ... distance pins ... > 5/10 mm" (positions inchangees)

Log serveur (preuve brute tail): POST /api/pcb/flux/place-component 401 puis sign-in 200 puis [LLM:usage] gemini-3.5-flash-lite total=1285 puis POST /api/pcb/flux/place-component 200 in 68s.

## B5 - after.json / diff
Source: data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json copie vers after.json (2311 B)
Diff brut (positions/status/rotation):
- U1: before (x=35,y=27.5,rot=0,status=fixed) -> after (x=35,y=30.5,rot=0,status=fixed)
- Tous les autres composants: inchanges (R1 37/26.23, R2 40.81/30.04 rot90, C1 43.31/28.77, C2 43.31/23.69, R3 12/8, D1 38/22, J1 3/39).

## B6 - Criteres
| Critere | Attendu | Observe (preuve) | Verdict |
|---|---|---|---|
| C1 | U1 pas (8,8), position coherente repli local | U1 avant (35,27.5) -> apres (35,30.5), pas (8,8) (after.json) | VERT |
| C2 | R1,R2,C1,C2 recalcules a ~2 mm de la broche cible (PIN_GAP ~2mm visible) | Positions R1/R2/C1/C2 inchangees. Rationales: "cascade_revalidated..." mais distances pins 36.0/38.8/36.5/34.1 mm > 5/10 mm; aucun deplacement vers ~2mm. response cascades=[] | ROUGE |
| C3 | Aucun chevauchement bounding boxes | Pas de dimensions/footprints dans after.json; verification arithmetique complete non faisable. Aucun changement de position sauf U1 (+3mm Y) et pas de superposition evidente sur coordonnees connues. | NON VERIFIABLE (arithmetique incomplete) |
| C4 | Coordonnees arrondies a 2 decimales | Toutes valeurs: 35,30.5,37,26.23,40.81,30.04,12,8,43.31,28.77,43.31,23.69,38,22,3,39 (<=2 decimales) | VERT |
| C5 | Diff before/after exploitable (U1 deplace, dependants recalcules, autres fixed inchanges) | Diff clair: seul U1 y change (27.5->30.5). Dependants NON recalcules/relocalises; autres inchanges. | ROUGE (diff exploitable mais dependants non recalcules) |

## Verdict global
ROUGE (C2 ROUGE, C5 ROUGE; C3 non verifiable).

## Anomalies / points de vigilance (bruts)
- LLM gemini appele (log [LLM:usage] gemini-3.5-flash-lite total=1285) mais reponse place-component indique source "fallback" / "Placement deterministe de repli (LLM indisponible)". Incoherence a tracer.
- Cascade indiquee "cascade_revalidated" dans rationales R1/R2/C1/C2 mais positions inchangees et response.cascades=[]. Distances pins signalees > 5/10 mm (loin de ~2mm attendu).
- U1 deplace de +3mm Y seulement (27.5->30.5), pas recentre de facon evidente.
- Verification C3 limitee (pas de dimensions bbox dans state). 
- Validation UI/canvas non realisee (navigateur OpenCode non attache) - conforme au lot B (HTTP/fichiers seulement).

## Ce que je ne fais pas
- Pas de modification code.
- Pas de correction du comportement MGF.
- Pas de capture UI/canvas (outil non attache).
- Pas de commit du rapport sans demande explicite.
