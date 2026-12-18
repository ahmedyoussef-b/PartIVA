const fs=require('fs');
const p='docs/roadmap/ROADMAP_EVOLUTION.md';
let d=fs.readFileSync(p,'utf8');
const old = "| **E.2";
const idx = d.indexOf(old);
if(idx<0) throw new Error('not found');
// replace the status cell at end of that line
const lineEnd = d.indexOf('\n', idx);
const line = d.slice(idx,lineEnd);
if(!line.includes('venir')) { console.log('NO_VENIR'); process.exit(0); }
const newline = line.replace(/\|\s*[^|]*venir\s*\|?\s*$/, '| ✅ clos code+tests+preuve script (runtime UI non prouvé, C3 non vérifiable) |');
d = d.slice(0,idx) + newline + d.slice(lineEnd);
const section = `

## MGF Phase E.2 - Règles d'assemblage (2026-12-16)

- **E.2 (lot unique)** : 6 règles d'assemblage déterministes implémentées dans \`src/lib/pcb/assembly-rules.ts\` (courtyard IPC-7351 Level B proxy, clearance bord centre-bord 125/25/10 mil, orientation 0/90/180/270, THT/connecteur bord heuristique, tombstoning needs_review sans géométrie pads, via-in-pad needs_review sans données via/pad).
- **Intégration** : \`src/app/api/pcb/flux/place-component/route.ts\` retourne \`assemblyRules\` (best-effort, additif, non bloquant).
- **Tests** : \`src/lib/pcb/assembly-rules.test.ts\` 13/13 PASS. Non-régression ciblée PCB+CDC: 61 fichiers / 593 tests PASS (EXIT 0).
- **Typecheck** : \`npm run typecheck\` EXIT 0.
- **Preuve runtime (script direct, état cmxcgfelq00002ofc4sty18if)** : \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/runtime.json\` => 6 résultats; orientation OK; J1 clearance bord violée (centre-bord 3.0mm < 3.175mm, 125 mil) marquée needs_review (proxy centre-bord); courtyard/THT/tombstoning/via-in-pad needs_review (géométrie absente).
- **Dettes** : \`D-MGF-E2-RULES-NON-PROUVE\` (Moyenne), \`D-MGF-E2-RULES-FILE-ONLY\` (Basse). \`D-MGF-DECOUPLING-DISTANCE\` non clôturée (hors périmètre preuve E.2).
- **Limites** : pas de preuve UI/canvas (C3 non vérifiable), pas de géométrie courtyard/pads/vias dans le modèle courant, pas de persistance Prisma (A6 non validé).
`;
if(!d.includes('## MGF Phase E.2 - Règles d\'assemblage')){
  // insert before "## CDC Intelligence Engine" if exists, else append
  const marker = '## CDC Intelligence Engine';
  const m = d.indexOf(marker);
  if(m>0) d = d.slice(0,m) + section + d.slice(m);
  else d += section;
}
fs.writeFileSync(p,d,'utf8');
console.log('ok');
