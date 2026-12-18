# MGF-J1-CLEARANCE-FIX

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`
Arbitrage: **mise à jour contrôlée** (pas de re-optimisation `place-component`).

## J1-1 — Mise à jour contrôlée `placement-state.json` (gitignored)

Fichier: `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` (gitignored, non versionné)

Avant:
```json
{"ref":"J1","x":3,"y":39,"rotation":0,"status":"fixed","score":70,"rationale":"Placement déterministe de repli (LLM indisponible) : J1 positionné dans le plateau 70 × 55 en fonction des composants déjà fixés."}
```

Après:
```json
{"ref":"J1","x":3.18,"y":39,"rotation":0,"status":"fixed","score":70,"rationale":"Placement déterministe de repli (LLM indisponible) : J1 positionné dans le plateau 70 × 55 en fonction des composants déjà fixés."}
```

Preuve: `before-after.json` (même dossier). `git check-ignore` confirme le fichier ignoré.

## J1-2 — Re-validation E.2 (script direct)

Script: `_eval3.mjs` (tsx). Source: `evaluateAssemblyRules` / `checkBoardClearance` (`src/lib/pcb/assembly-rules.ts`).

Résultat (brut):
```json
{
  "j1": {"x": 3.18, "y": 39, "rotation": 0, "status": "fixed"},
  "centerToEdgeLeftMm": 3.18,
  "threshold": 3.175,
  "clearanceOk": true,
  "globalOk": false,
  "clearanceRuleOk": true
}
```

`runtime.json` (complet): `checkBoardClearance_J1.ok=true`, `severity=info`, `message="Clearance bord OK (contrôle centre-bord) pour 1 composant(s)."`, `needs_review=false`.
Évaluation complète: `clearance_bord` OK; `globalOk=false` dû aux autres règles E.2 en `needs_review` (tombstoning/via-in-pad/courtyard/THT) — comportement attendu, inchangé.

## J1-3 — Test unitaire

Ajout dans `src/lib/pcb/assembly-rules.test.ts`:
- `clearance bord: J1 x=3.0 fails (3.0 < 3.175mm) then x=3.18 passes (>=3.175mm)`

Sortie brute:
```
 RUN  v5.1.1 F:/PartIVA
 Test Files  1 passed (1)
      Tests  14 passed (14)
```

## J1-4 — Non-régression + typecheck

Commande: `.\node_modules\.bin\vitest.cmd run src/lib/pcb src/app/api/pcb`
```
 Test Files  1 failed | 76 passed (77)
      Tests  5 failed | 752 passed (757)
```
Échec unique: `src/app/api/pcb/requirements/compile/route.test.ts` (5 tests) — **pré-existant** (`D-COMPILE-TEST-DESYNC`, attendu v7 hash vs v5). Aucun échec MGF/PCB hors ce fichier connu.

Typecheck:
```
> atelier-pieces-industrielles@0.1.0 typecheck
> node scripts/typecheck.mjs
...
Running type check...
EXIT:0
```

## J1-5 — Dettes / état

- `docs/etat/DETTES.md`: ajout `D-MGF-J1-CLEARANCE-BORD` (Basse) — **Résolu (2026-12-16)** (preuve spec `9e86893` + fix contrôlé + runtime + test).
- `docs/etat/ETAT_COURANT.md`: ligne `MGF-J1-CLEARANCE-FIX (2026-12-16, clos)` ajoutée.

## J1-6 — Commit

Voir `git show --stat --oneline HEAD` (commit du lot).

## Verdict

**VERT**. J1 déplacé `x:3.0 -> 3.18` (marge 0.005mm au-dessus du seuil 3.175mm), clearance bord E.2 validée (`ok=true`), test ajouté (14/14), non-régression PCB/API hors compile.test.ts pré-existant, typecheck EXIT 0.

## Limites / vigilance
- `placement-state.json` **gitignored**: correction runtime non versionnée (preuve before/after + runtime.json fournies).
- Marge minimale (0.005mm). Alternative conservative `x=3.2` possible si requis.
- DESIGN1 source J1 inchangé (`xMm=6,yMm=24`).
- Pas de re-optimisation MGF (arbitrage respecté).
