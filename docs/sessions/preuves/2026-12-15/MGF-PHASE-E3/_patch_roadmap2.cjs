const fs=require('fs');
const p='docs/roadmap/ROADMAP_EVOLUTION.md';
let d=fs.readFileSync(p,'utf8');
const marker='| **E.3';
const idx=d.indexOf(marker);
if(idx<0) throw new Error('not found');
const lineEnd=d.indexOf('\n',idx);
let line=d.slice(idx,lineEnd);
if(line.includes('venir')) line=line.replace(/\|\s*[^|]*venir\s*\|?\s*$/, '| ✅ clos code+tests+preuve script (MGF-E3-a, runtime UI non prouvé) |');
d=d.slice(0,idx)+line+d.slice(lineEnd);
const section = `

## MGF-E3-a - Règles de qualité (2026-12-16)

- **MGF-E3-a (lot unique, nommage anti-collision NET E.3)** : 6 domaines explicites roadmap E.3 implémentés dans \`src/lib/pcb/quality-rules.ts\` (regroupement fonctionnel, séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop file-only).
- **Intégration** : \`src/app/api/pcb/flux/place-component/route.ts\` retourne \`qualityRules\` (best-effort, additif).
- **Tests** : \`src/lib/pcb/quality-rules.test.ts\` 15/15 PASS. Non-régression PCB+CDC: 62 fichiers / 608 tests PASS (EXIT 0).
- **Typecheck** : \`npm run typecheck\` EXIT 0.
- **Preuve runtime (script direct, design chargé, état cmxcgfelq00002ofc4sty18if)** : \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E3/runtime.json\` => designLoaded=true ; HPWL=243.05mm OK (<500mm) ; cache miss/hit clé déterministe ; feedback loop file-only 0 entrée ; regroupement/thermique/fiduciaux needs_review (tags/données absents).
- **D-MGF-DECOUPLING-DISTANCE** : non couverte par MGF-E3-a (regroupement fonctionnel = centroïdes analogique/numérique, pas règle C2-U1 <=5mm) => dette maintenue active.
- **Dettes** : \`D-MGF-E3-RULES-NON-PROUVE\` (Moyenne), \`D-MGF-E3-RULES-FILE-ONLY\` (Basse), \`D-MGF-E3-NOMMAGE-COLLISION-NET\` (Basse).
- **Limites** : mapping #5/#7/#8/#11/#18/#20 non détaillé dans roadmap (seuls 6 domaines nommés implémentés) ; pas de preuve UI/canvas ; données thermiques/fiduciaux/tags fonctionnels absentes => needs_review.
`;
if(!d.includes('## MGF-E3-a - Règles de qualité')){
  const m=d.indexOf('## CDC Intelligence Engine');
  if(m>0) d=d.slice(0,m)+section+d.slice(m); else d+=section;
}
fs.writeFileSync(p,d,'utf8');
console.log('ok');
