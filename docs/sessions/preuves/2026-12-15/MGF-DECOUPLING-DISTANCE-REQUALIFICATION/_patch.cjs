const fs=require('fs');
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
const marker = '### `D-MGF-DECOUPLING-DISTANCE`';
const idx = d.indexOf(marker);
if(idx<0) throw new Error('not found');
const end = d.indexOf('### `D-MGF-ADOPTED-FLUX-IMPLICITE`', idx);
if(end<0) throw new Error('end not found');
const replacement = `### \`D-MGF-DECOUPLING-DISTANCE\` - C2 à 21,63 mm de U1 (> 5 mm, règle DESIGN1) (Moyenne)

- **Statut :** Résolution partielle (2026-12-16)
- **Origine (O4, 2026-12-15) :** remontée depuis \`D-NET-DECOUPLING-DISTANCE\` (NET clos). Écart de **placement MGF**, pas de netlist.
- **Cause initiale :** distance centre-à-centre C2-U1 mesurée depuis \`DESIGN1.placement\` = 21,63 mm (> 5 mm). Aucune correction inventée.
- **Analyse (2026-12-16, \`c04a1cf\`, \`docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md\`) :**
  - DESIGN1 source: C2 \`(38,8)\` / U1 \`(20,20)\` => centre-à-centre **21.633 mm** (>5).
  - Placement runtime actuel (\`placement-state.json\`, après B4/V2): U1 \`(35,30.5)\`, C2 \`(43.31,23.69)\` => centre-à-centre 10.74 mm ; **distance pin-à-pin C2.1-U1.8 = 3.606 mm <= 5 mm** (contrainte E.1 satisfaite).
  - Règle codée: \`design-rules.ts\` \`C2_U1_MAX_MM=5\` (pin-à-pin C2.1-U1.8, fallback centre-à-centre) ; \`place-cascade.ts\` repositionne si gap > maxMm.
- **Référentiel (arbitrage coordinateur, 2026-12-16) :** le référentiel runtime fait foi (pin-à-pin). La contrainte runtime est satisfaite.
- **Résiduel :** DESIGN1 source inchangé (centre-à-centre 21.63 mm). Dette non entièrement close tant que l'ambiguïté référentiel DESIGN1 source vs runtime n'est pas clarifiée / ou DESIGN1 source mis à jour.
- **Condition de résolution complète :** clarifier le référentiel (\`D-MGF-DECOUPLING-REFERENTIEL-AMBIGU\`) puis soit mettre à jour DESIGN1 source, soit acter explicitement que DESIGN1 est un état initial figé et que la contrainte s'applique au runtime.

`;
d = d.slice(0,idx) + replacement + d.slice(end);
fs.writeFileSync(p,d,'utf8');
console.log('ok');
