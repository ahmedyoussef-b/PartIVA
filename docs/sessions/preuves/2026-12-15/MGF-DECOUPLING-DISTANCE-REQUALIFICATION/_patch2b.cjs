const fs=require('fs');
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
if(d.includes('### `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU`')) { console.log('ALREADY'); process.exit(0); }
const anchor = "- **Condition de résolution complète :** clarifier le référentiel (`D-MGF-DECOUPLING-REFERENTIEL-AMBIGU`) puis soit mettre à jour DESIGN1 source, soit acter explicitement que DESIGN1 est un état initial figé et que la contrainte s'applique au runtime.";
const add = `

### \`D-MGF-DECOUPLING-REFERENTIEL-AMBIGU\` — Référentiel découplage ambigu (DESIGN1 source vs runtime, centre-à-centre vs pin-à-pin) (Basse)

- **Statut :** Active
- **Cause (2026-12-16, analyse \`c04a1cf\`) :** la dette \`D-MGF-DECOUPLING-DISTANCE\` mesure DESIGN1 source en centre-à-centre (21.63mm), tandis que la règle E.1/runtime contrôle le pin-à-pin (C2.1-U1.8 <= 5mm, runtime 3.606mm OK). Référentiel non clarifié.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md\`, \`src/lib/pcb/design-rules.ts\`, \`src/lib/pcb/place-cascade.ts\`, \`data/pcb-designs/cmxcgfelq00002ofc4sty18if.json\`.
- **Condition de résolution :** décision explicite (DESIGN1 source figé vs mis à jour; métrique centre-à-centre vs pin-à-pin) puis action doc/code correspondante.`;
if(!d.includes(anchor)) throw new Error('anchor not found');
d=d.replace(anchor, anchor + add);
fs.writeFileSync(p,d,'utf8');
console.log('ok');
