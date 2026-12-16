# MGF-C3-DIMENSIONS-VERIF — Rapport (lecture seule)

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`
Dette: `D-MGF-VALIDATION-C3-NON-VERIFIABLE` (Basse)

## Objet

Vérifier si les dimensions (bbox width/height) des composants sont disponibles dans DESIGN1 / `placement-state.json` / type, pour permettre la vérification arithmétique de C3 (chevauchement) sans UI.

## Preuves brutes

### 1) DESIGN1 placement.components (dimensions/bbox ?)

Source: `data/pcb-designs/cmxcgfelq00002ofc4sty18if.json` -> `placement.components`

| ref | footprint | xMm | yMm | rotationDeg | bbox/width/height |
|---|---|---:|---:|---:|---|
| U1 | null | 20 | 20 | 0 | absent |
| R1 | null | 6 | 6 | 0 | absent |
| R2 | null | 20 | 42 | 0 | absent |
| R3 | null | 45 | 24 | 0 | absent |
| C1 | null | 6 | 42 | 0 | absent |
| C2 | null | 38 | 8 | 0 | absent |
| D1 | null | 60 | 22 | 0 | absent |
| J1 | null | 6 | 24 | 0 | absent |

=> Pas de footprint, pas de bbox/size dans `placement.components`.

### 2) DESIGN1 netlist.components (footprints disponibles)

Source: `data/pcb-designs/cmxcgfelq00002ofc4sty18if.json` -> `netlist.components`

- U1: `Package_DIP:DIP-8_W7.62mm`
- R1/R2/R3: `Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal`
- C1/C2: `Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm`
- D1: `LED_THT:LED_D5.0mm`
- J1: `Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical`

=> Footprints présents (noms contiennent des indices dimensionnels), mais **aucun champ bbox/width/height explicite**.

### 3) placement-state.json (composants réels)

Source: `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` -> `components`

Champs observés: `ref,x,y,rotation,status` (+ score/rationale dans le type; pas de bbox/size).
Exemple positions actuelles: U1(50,50), R1(42,50), R2(59.62,48.73), R3(23,22), C1(55.31,46.19), C2(55.31,46.19), D1(38,22), J1(3,39).

=> Pas de bbox/size. Note factuelle: C1 et C2 partagent la même position (55.31,46.19) — indice fort de chevauchement, mais sans bbox canonique la preuve arithmétique C3 reste incomplète.

### 4) Type PlacementStateComponent

Source: `src/lib/pcb/placement-state.ts:13-21`

```ts
export interface PlacementStateComponent {
  ref: string;
  x: number;
  y: number;
  rotation: number;
  status: PlacementStatus;
  score: number | null;
  rationale: string | null;
}
```

=> Aucun champ bbox/width/height.

## Conclusion

- **Dimensions bbox explicites disponibles dans DESIGN1 ?** Non.
- **Disponibles dans placement-state.json ?** Non.
- **Disponibles dans le type ?** Non.
- **Indices existants :** noms de footprints netlist (contiennent des dimensions nominales), mais pas de bbox canonique exploitable sans règle de mapping.

## Décision recommandée (pour coordinateur)

- **Option code (possible mais non triviale)** : introduire un mapping bbox déterministe par footprint (source: nom footprint / table locale) + stocker `bboxMm:{w,h}` dans le state + test de chevauchement AABB + preuve runtime. Risque: mapping approximatif = "valeur inventée" si non sourcé; nécessite définition explicite des dimensions.
- **Option doc-only (sûre, Basse)** : clore `D-MGF-VALIDATION-C3-NON-VERIFIABLE` par clarification — C3 non vérifiable arithmétiquement sans bbox canonique; constat factuel "C1/C2 même coordonnée" documenté comme signal, mais pas preuve C3 complète. Ne pas inventer de bbox.

Aucune modification code/état effectuée (lecture seule).