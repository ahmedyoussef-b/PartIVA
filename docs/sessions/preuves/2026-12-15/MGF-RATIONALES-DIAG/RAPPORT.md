# MGF-RATIONALES-DIAG (lecture seule)

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`
Dette: `D-MGF-RATIONALES-STALE` (Basse)

## Objet

Diagnostiquer pourquoi les rationales `cascade_revalidated` de R1/R2/C1/C2 affichent des distances 36.0/38.8/36.5/34.1 mm alors que la geometrie reelle est ~2.0 mm (before) / ~3.606 mm (after).

## Preuves brutes

### 1) before.json (MGF-VALIDATION-HTTP) - rationales + positions

Source: `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json`

- U1: x=35, y=27.5, rotation=0
- R1: x=37, y=26.23, rotation=0
  rationale: "cascade_revalidated : R1 replace apres deplacement de U1 (distance pins 36.0 mm > 10 mm)."
- R2: x=40.81, y=30.04, rotation=90
  rationale: "cascade_revalidated : R2 replace apres deplacement de U1 (distance pins 38.8 mm > 10 mm)."
- C1: x=43.31, y=28.77, rotation=0
  rationale: "cascade_revalidated : C1 replace apres deplacement de U1 (distance pins 36.5 mm > 10 mm)."
- C2: x=43.31, y=23.69, rotation=0
  rationale: "cascade_revalidated : C2 replace apres deplacement de U1 (distance pins 34.1 mm > 5 mm)."

### 2) after.json (MGF-VALIDATION-HTTP) - meme rationales, U1 deplace

Source: `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/after.json`

- U1: x=35, y=30.5, rotation=0 (deplace)
- R1/R2/C1/C2: positions identiques a before.json, rationales IDENTIQUES (36.0/38.8/36.5/34.1 mm).

### 3) Code - place-cascade.ts (generation rationale)

Source: `src/lib/pcb/place-cascade.ts`

- L74: `const gap = pinDistanceBetween(toCandidate(dep), rule.pin, toCandidate(moved), rule.movedPin, design);`
- L75: `if (gap !== null && gap <= rule.maxMm) continue;`  (aucune mise a jour rationale si deja conforme)
- L89-102: repositionne le dep pres de U1
- L104: `const rationale = \`cascade_revalidated : ${rule.ref} replace apres deplacement de ${movedRef} (distance pins ${gap?.toFixed(1) ?? '?'} mm > ${rule.maxMm} mm).\`;`
- L116: ecrit `rationale` sur le dep repositionne

Observation: le `gap` logge est la distance PRE-repositionnement (calculee avant le move, ligne 74). Si le dep est deja conforme (L75), la fonction fait `continue` et ne rafraichit jamais la rationale existante.

### 4) Code - design-rules.ts (calcul distance)

Source: `src/lib/pcb/design-rules.ts`

- L36-52: `pinDistanceBetween` = distance pin-a-pin via `pinOffsetFromDesign` + `rotateOffset` (pas centre-a-centre).
- L4: importe depuis `./pin-offsets`.
- L78: C2.1-U1.8 utilise `pinDistanceBetween` avec fallback centre-a-centre seulement si offset indisponible.

### 5) Code - pin-offsets.ts (offsets utilises)

Source: `src/lib/pcb/pin-offsets.ts`

- DIP8 U1: pin7 {dx:3.81,dy:-1.27}, pin6 {dx:3.81,dy:1.27}, pin8 {dx:3.81,dy:-3.81}
- AXIAL R1/R2: pin1 {dx:-3.81,dy:0}, pin2 {dx:3.81,dy:0}
- C_DISC C1/C2: pin1 {dx:-2.5,dy:0}, pin2 {dx:2.5,dy:0}
- rotateOffset: 0/90/180/270 supportes.

## Calculs de verification (reproductibles)

### A. Distances pin-a-pin avec positions before.json (U1 35,27.5)
- R1.2-U1.7 = 2.000 mm
- R2.1-U1.7 = 2.000 mm (R2 rotation 90)
- C1.1-U1.6 = 2.000 mm
- C2.1-U1.8 = 2.000 mm
(centre-a-centre: R1-U1 2.369, R2-U1 6.341, C1-U1 8.406, C2-U1 9.142 mm)

### B. Distances pin-a-pin avec positions after.json (U1 35,30.5, deps inchanges)
- R1.2-U1.7 = 3.606 mm
- R2.1-U1.7 = 3.606 mm
- C1.1-U1.6 = 3.606 mm
- C2.1-U1.8 = 3.606 mm
=> Tous <= seuils (10/10/10/5 mm). Conforme.

### C. Distances si deps aux positions initiales DESIGN1 vs U1(35,27.5) (pin-a-pin)
- R1 init(6,6): 35.4 mm
- R2 init(20,42): 22.3 mm
- C1 init(6,42): 37.7 mm
- C2 init(38,8): 16.0 mm
(centre-a-centre init: 36.1 / 20.9 / 32.4 / 19.7 mm)
=> Ne reproduit pas exactement 36.0/38.8/36.5/34.1 (les positions pre-cascade reelles des deps au moment du cascade d'origine ne sont pas les initiales DESIGN1; elles ne sont pas recuperables depuis l'etat repo actuel).

## Cause (verdict)

**Cause = rationale stale (message non rafraichi), PAS un bug de calcul de distance.**

1. `pinDistanceBetween` est correct (pin-a-pin, offsets/rotation verifies; calculs A/B coherents).
2. Les valeurs 36.0/38.8/36.5/34.1 mm sont des distances pin-a-pin PRE-repositionnement calculees par `place-cascade.ts:74` lors d'un cascade anterieur (quand les deps etaient loin de U1). Elles etaient vraies a ce moment-la.
3. Le cascade repositionne les deps (L89-117) mais conserve le `gap` pre-repositionnement dans le texte de rationale (L104). Le message decrit l'evenement passe ("etait a X mm > seuil, donc replace"), pas la distance courante.
4. Lors d'un cascade ulterieur, si le dep est deja conforme (cas after.json: 3.606 mm <= seuil), `place-cascade.ts:75` fait `continue` et ne met JAMAIS a jour la rationale. C'est ce qui rend la rationale stale/incoherente par rapport a la geometrie courante.
5. Ce n'est pas un calcul centre-a-centre (le code utilise pinDistanceBetween; centre-a-centre donnerait d'autres valeurs, cf. A/C).

## Impact

- Basse (cosmetique/traçabilite): les positions sont correctes; seule la rationale textuelle est trompeuse.
- Risque de confusion audit (constate dans D-MGF-RATIONALES-STALE).

## Options de correction (pour lot separe, decision coordinateur)

- Option A (minimale, recommandee): quand `gap <= rule.maxMm` (L75), rafraichir la rationale pour refleter la distance courante (ex: "conforme (distance pins X mm <= Y mm)") OU laisser l'ancienne mais en clarifiant. Attention a ne pas ecraser une info utile sans raison.
- Option B: lors du repositionnement (L104), ajouter aussi la distance post-repositionnement.
- Option C: doc-only (accepter le libelle historique) — faible valeur car trompeur.

Aucune modification code effectuee dans ce lot (diagnostic seul).
