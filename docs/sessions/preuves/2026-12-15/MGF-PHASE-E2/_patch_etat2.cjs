const fs=require('fs');
const p='docs/etat/ETAT_COURANT.md';
let d=fs.readFileSync(p,'utf8');
const needle='D-MGF-DECOUPLING-DISTANCE';
const idx=d.indexOf(needle);
if(idx<0){console.log('NO'); process.exit(1);} 
const lineEnd=d.indexOf('\n', idx);
const add = "\n**MGF Phase E.2 (2026-12-16, clos code+tests+preuve script) :** 6 règles d'assemblage déterministes (`src/lib/pcb/assembly-rules.ts`, 13 tests) intégrées à `place-component` (`assemblyRules` additif). Preuve script direct état `cmxcgfelq00002ofc4sty18if`: orientation OK, clearance bord J1 violée (centre-bord 3.0mm < 3.175mm, proxy), autres règles needs_review (géométrie absente). Validation UI/C3 non prouvée. Dettes: `D-MGF-E2-RULES-NON-PROUVE`, `D-MGF-E2-RULES-FILE-ONLY`. **Prochaine étape MGF:** Phase E.3 (règles de qualité) après arbitrage; validation UI C3 manuelle reste ouverte.";
if(d.includes('MGF Phase E.2 (2026-12-16')){console.log('ALREADY'); process.exit(0);} 
d=d.slice(0,lineEnd)+add+d.slice(lineEnd);
fs.writeFileSync(p,d,'utf8');
console.log('ok');
