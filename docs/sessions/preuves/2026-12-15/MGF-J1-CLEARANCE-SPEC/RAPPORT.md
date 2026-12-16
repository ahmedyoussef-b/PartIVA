# MGF-J1-CLEARANCE-SPEC - Lecture (read-only)

Date: 2026-12-16
Projet: cmxcgfelq00002ofc4sty18if

## 1) État runtime J1 (placement-state.json)
Source: `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json`

```json
{
  "ref": "J1",
  "x": 3,
  "y": 39,
  "rotation": 0,
  "status": "fixed",
  "score": 70,
  "rationale": "Placement déterministe de repli (LLM indisponible) : J1 positionné dans le plateau 70 × 55 en fonction des composants déjà fixés."
}
```

Board:
```json
{"widthMm":70,"heightMm":55,"originX":0,"originY":0}
```

## 2) DESIGN1 J1
Source: `data/pcb-designs/cmxcgfelq00002ofc4sty18if.json`

Placement:
```json
{"ref":"J1","name":"Connector 2-pin","xMm":6,"yMm":24,"rotationDeg":0,"side":"top","note":"5V input"}
```
Netlist:
```json
{"ref":"J1","name":"Connector 2-pin","footprint":"Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical","role":"5V input"}
```

## 3) Règle E.2 (assembly-rules.ts)
- `EDGE_CLEARANCE_MIL = { connector: 125, tht: 25, smd: 10 }`
- `checkBoardClearance()`:
  - classifie connecteur via `isConnector(ref, footprint)` (`/^J|P|CN|CONN/` ou footprint connector/pinheader...)
  - distance centre-bord = min(x-originX, originX+width-x, y-originY, originY+height-y)
  - seuil connecteur = 125 mil * 0.0254 = **3.175 mm**
  - si dist < seuil => violation `clearance_bord` (error, needs_review=true, base "center-to-edge (no courtyard geometry)")
- Preuve code: `src/lib/pcb/assembly-rules.ts:EDGE_CLEARANCE_MIL`, `checkBoardClearance()` lignes ~100-130.

## 4) Calcul actuel
- J1 (3,39), board 0..70 x 0..55
- dist gauche = 3 - 0 = **3.0 mm**
- dist droite = 70 - 3 = 67 mm
- dist bas = 39 - 0 = 39 mm
- dist haut = 55 - 39 = 16 mm
- min = **3.0 mm**
- seuil connecteur = 125 mil = **3.175 mm**
- déficit = **0.175 mm** (3.0 < 3.175) => violation confirmée.

## 5) Déplacement minimal proposé (spec)
- Conserver y=39, rotation=0.
- Déplacer x de 3.0 à **3.18 mm** (arrondi 2 décimales) => dist gauche 3.18 mm >= 3.175 mm (passe).
- Alternative conservative: x=3.2 mm.
- Ne pas déplacer vers le bord (x<3.175) ni hors plateau.

## 6) Contrainte d'application
- J1 est `status=fixed` dans placement-state.json.
- Un fix nécessite ré-optimisation explicite (`place-component` avec `ref:"J1"`) ou mise à jour contrôlée du state; ne pas modifier le code source dans ce lot de lecture.
- `D-MGF-CLEARANCE-BORD-CONNECTOR` à tracer si correction faite (ou noter sous E.2).

## Conclusion
Défaut réel confirmé (J1 connecteur, 3.0mm < 3.175mm). Correction minimale: x 3.0 -> 3.18 (ou 3.2) mm, y inchangé. Lot code possible (petit) après arbitrage.
