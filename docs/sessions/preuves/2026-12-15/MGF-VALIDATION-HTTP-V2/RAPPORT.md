# MGF Validation HTTP V2 - Revalidation (critere C2/C5 corrige)

Date: 2026-12-16
Base: preuves B4 existantes (aucune reexecution HTTP, aucune modification code)
- before: docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json
- after:  docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/after.json
- requete/reponse B4: docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/request-b4.json, response-b4.json
- rapport B4: docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/RAPPORT.md
- diagnostic: docs/sessions/preuves/2026-12-15/MGF-DIAG-CASCADE/RAPPORT.md

## V1 - Relecture before/after + distances pin-a-pin (preuve brute)

before.json / after.json confirmes presents (2311 B chacun, copies B3/B5).
U1: before (35,27.5,rot0) -> after (35,30.5,rot0). Seul changement.

Calcul distances (script `_calc.ps1`, offsets identiques a `src/lib/pcb/pin-offsets.ts`, regles `src/lib/pcb/place-cascade.ts`):
```
BEFORE R1.pin2-U1.pin7 = 2,000 mm (max 10) => OK<=MAX
BEFORE R2.pin1-U1.pin7 = 2,000 mm (max 10) => OK<=MAX
BEFORE C1.pin1-U1.pin6 = 2,000 mm (max 10) => OK<=MAX
BEFORE C2.pin1-U1.pin8 = 2,000 mm (max 5)  => OK<=MAX
AFTER  R1.pin2-U1.pin7 = 3,606 mm (max 10) => OK<=MAX
AFTER  R2.pin1-U1.pin7 = 3,606 mm (max 10) => OK<=MAX
AFTER  C1.pin1-U1.pin6 = 3,606 mm (max 10) => OK<=MAX
AFTER  C2.pin1-U1.pin8 = 3,606 mm (max 5)  => OK<=MAX
```

## V2 - C2 re-evalue (critere corrige)

Critere C2 corrige: "dependants revalides (distance pin-a-pin <= seuil max)" - pas "repositionnes a ~2 mm".
- R1/R2/C1/C2 tous <= seuil apres move (3.606 <= 10/10/10/5). Aucun depassement.
- Le code `revalidateDependents` ne repositionne que si `gap > maxMm` (sinon continue). `cascades=[]` est donc coherent.
Verdict C2: **VERT (critere corrige)**.

## V3 - C5 re-evalue (critere corrige)

Critere C5 corrige: "diff exploitable: U1 deplace, dependants revalides (inchanges si <= seuil, repositionnes si > seuil), autres fixed inchanges".
- Diff brut: seul U1 change (35,27.5 -> 35,30.5). R1/R2/C1/C2/R3/D1/J1 inchanges.
- Dependants R1/R2/C1/C2 restent dans seuil (V2) => inchanges attendu.
Verdict C5: **VERT (critere corrige)**.

## C1/C3/C4 (inchangés)

| Critere | Verdict | Preuve |
|---|---|---|
| C1 U1 pas (8,8) | VERT | U1 (35,27.5)->(35,30.5) |
| C2 dependants revalides <= seuil (corrige) | VERT | distances 3.606mm <= 10/10/10/5 (V1) ; cascades=[] attendu |
| C3 aucun chevauchement | NON VERIFIABLE | pas de bbox/dimensions dans placement-state.json; pas de capture UI/canvas |
| C4 coords arrondies 2 decimales | VERT | toutes coords <= 2 decimales |
| C5 diff exploitable (corrige) | VERT | seul U1 bouge; dependants inchanges car <= seuil; autres inchanges |

## Verdict global

**VERT AVEC RESERVE** (C1/C2/C4/C5 VERT, C3 NON VERIFIABLE).
Reserve: validation UI/canvas manuelle requise pour C3 (chevauchement visuel) et confirmation ergonomique "Re-optimiser U1". Le correctif 8e32187 est valide sur le comportement HTTP/verifiable par fichiers.

## V4 - Dettes tracees (DETTES.md)

Ajouts (preuves: docs/etat/DETTES.md lignes 1716-1742):
- `D-MGF-RATIONALES-STALE` (Basse) - rationales cascade stale (36/38/36/34 mm) incoherentes avec geometrie (~2.0mm avant, ~3.606mm apres).
- `D-MGF-FALLBACK-SOURCE-INCOHERENT` (Basse) - log LLM usage gemini present mais reponse source=fallback/"LLM indisponible".
- `D-MGF-VALIDATION-C3-NON-VERIFIABLE` (Basse) - C3 non verifiable sans UI/bbox.
- `D-MGF-ETAT-R3-NON-DOCUMENTE` (Basse) - R3 fixed absent de l'etat attendu v8.40.

## Anomalies secondaires (rappel)

- Rationales stale preexistantes dans before.json (non produites par B4). Cause non prouvee.
- Message fallback trompeur vs appel LLM observe.
- Revalidation B4 basee sur HTTP/fichiers uniquement (pas UI).

## Ce que je ne fais pas

- Aucune modification code.
- Aucune reexecution HTTP/UI.
- Pas de commit.
