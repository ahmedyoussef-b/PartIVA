import fs from 'node:fs';
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
const start=d.indexOf('### `D-COMPILE-TEST-DESYNC`');
const end=d.indexOf('### `D-RAG-ELK-SPEC-NON-EMIS`');
if(start<0||end<0){ console.log('NOT_FOUND',start,end); process.exit(1); }
const neu = `### \`D-COMPILE-TEST-DESYNC\` - Tests compile/route.test.ts désalignés du code (Basse)

- **Statut :** Résolu (2026-12-16)
- **Cause (2026-12-15, CDC-2) :** \`src/app/api/pcb/requirements/compile/route.test.ts\` échoue 5/15 (attend "CONTRAINTES D'EXCLUSION FORMELLES" vs prompt actuel "INTERDICTIONS ABSOLUES...", attend cache key \`pcb:compile:v5:\` vs \`v7\`, et 3 assertions de forme/comportement désalignées). CDC-2 a seulement ajouté mock \`searchRag\`; échecs non causés par CDC-2 mais préexistants/desync.
- **Résolution (2026-12-16, Option A - aligner tests sur contrat route v7/v8, sans modifier \`route.ts\`) :** F1 prompt \`INTERDICTIONS ABSOLUES\`/assertions actuelles; F2 statut \`proposed\` (contrat v7/v8); F3 interdiction conservée + \`to_verify\` (cache v7 non écrit, v8 delta/init écrit); F4 setCache v8 global/init attendu (gate v7 \`!needsReview\` conservé); F5 cache key \`v7\`. Test ciblé: 15/15 PASS. Non-régression PCB+API: 77 files / 757 tests PASS. Typecheck EXIT 0.
- **Preuves:** \`docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-DIAG/RAPPORT.md\`, \`docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-FIX/RAPPORT.md\`.

`;
d=d.slice(0,start)+neu+d.slice(end);
fs.writeFileSync(p,d,'utf8');
console.log('OK');
