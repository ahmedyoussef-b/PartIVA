# MGF D-MGF-DECOUPLING-DISTANCE - Spec/Analyse (read-only)

Date: 2026-12-16

## 1) Dette (docs/etat/DETTES.md)

`D-MGF-DECOUPLING-DISTANCE` (Moyenne, Active)
- Origine (O4, 2026-12-15): remontée depuis `D-NET-DECOUPLING-DISTANCE` (NET clos). Écart de placement MGF, pas de netlist.
- Cause: distance centre-à-centre C2-U1 mesurée depuis `DESIGN1.placement` = 21,63 mm (> 5 mm, règle DESIGN1). Aucune correction inventée.
- Condition de résolution: traiter en E.2 (courtyard/bord) ou E.3 (regroupement fonctionnel/découplage), corriger le placement MGF (C2 près de U1), puis rejouer la mesure dans le rapport de vérification NET.

## 2) Références ETAT/ROADMAP

- ETAT_COURANT:23/32 mentionne dette active (C2 à 21.63 mm de U1 > 5 mm) à traiter en E.2/E.3; MGF-E3-a n'a pas couvert.
- ROADMAP:711 note prérequis `D-MGF-DECOUPLING-DISTANCE` C2-U1 21.63mm>5mm à traiter en E.3-a/E.2.

## 3) Code existant (preuve)

- `src/lib/pcb/design-rules.ts:31-87`:
  - `C2_U1_MAX_MM = 5`
  - règle decoupling: si règle C2/decoupl présente et U1/C2 placés, calcule `pinDistanceBetween(c2,'1',u1,'8',design) ?? distance(c2,u1)` puis viole si `> 5mm`.
- `src/lib/pcb/place-cascade.ts:19-25,55-114`:
  - `U1_DEPENDENCIES` inclut `{ ref:'C2', pin:'1', movedPin:'8', maxMm:5 }`
  - `revalidateDependents` repositionne un dépendant seulement si `gap !== null && gap <= rule.maxMm` est faux (donc si gap null ou > maxMm).
- `src/lib/pcb/pin-offsets.ts`: DIP8 U1 pin8 = (+3.81,-3.81), C_DISC C2 pin1 = (-2.5,0).

## 4) Mesures (brutes)

### DESIGN1 source (`data/pcb-designs/cmxcgfelq00002ofc4sty18if.json`)
- C2 = (38, 8, rot 0)
- U1 = (20, 20, rot 0)
- Distance centre-à-centre = 21.6333 mm (>5)  => correspond exactement à la dette.

### Placement runtime actuel (`data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json`, après B4)
- U1 = (35, 30.5, rot 0)
- C2 = (43.31, 23.69, rot 0)
- Distance centre-à-centre = 10.74 mm (encore >5 en centre-à-centre)
- Distance pin-à-pin C2.1-U1.8 = 3.606 mm (<=5) [calculé via offsets pin-offsets.ts / preuve V2]

## 5) Analyse (factuelle)

- La règle est **déjà codée** (E.1 design-rules + place-cascade): seuil 5mm C2.1-U1.8.
- Le "21.63mm" de la dette provient du **DESIGN1.placement source** (initial), pas du placement runtime actuel.
- Le placement runtime actuel respecte la contrainte pin-à-pin (3.606mm <= 5mm) mais pas une lecture centre-à-centre (10.74mm). La règle codée utilise pin-à-pin (E.1).
- Donc la dette mélange deux référentiels: (a) DESIGN1 source (centre-à-centre 21.63mm) et (b) conformité règle pin-à-pin.

## 6) Options de résolution (sans coder)

1. **Clore dette avec preuve nuancée**: documenter que la règle pin-à-pin E.1 est satisfaite en runtime (3.606mm) mais que DESIGN1 source conserve la position initiale 21.63mm; décider si la dette vise la source DESIGN1 ou le placement résultant. Risque: clôture abusive si la dette vise DESIGN1.
2. **Corriger DESIGN1 source**: repositionner C2 dans `data/pcb-designs/...json` (ou générateur) pour être <=5mm pin-à-pin/près de U1, puis rejouer mesure. Impact source de vérité design.
3. **Corriger via pipeline placement**: forcer une ré-optimisation/repositionnement qui écrit un placement conforme (déjà vrai en runtime state) et formaliser la mesure sur le bon référentiel.
4. **Ne pas clore**: garder active jusqu'à décision explicite du référentiel (DESIGN1 source vs placement runtime) + preuve de mesure rejouée.

## 7) Recommandation minimale
- Avant code: arbitrer le référentiel de la dette (DESIGN1.placement source vs placement-state runtime). 
- Si référentiel = règle pin-à-pin runtime: dette potentiellement clôturable avec preuve de mesure (3.606mm) + capture rapport.
- Si référentiel = DESIGN1 source centre-à-centre: correction DESIGN1 requise (lot séparé), puis mesure.

Aucune modification de code effectuée.