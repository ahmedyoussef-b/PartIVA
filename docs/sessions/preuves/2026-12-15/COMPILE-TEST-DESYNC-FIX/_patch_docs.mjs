import fs from 'node:fs';

// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');
  const old = `### \`D-COMPILE-TEST-DESYNC\` - Tests compile/route.test.ts désalignés du code (Basse)

- **Statut :** Active
- **Cause (2026-12-15, CDC-2) :** \`src/app/api/pcb/requirements/compile/route.test.ts\` échoue 5/15 (attend "CONTRAINTES D'EXCLUSION FORMELLES" vs prompt actuel "INTERDICTIONS ABSOLUES...", attend cache key \`pcb:compile:v5:\` vs \`v7\`, et 3 assertions de forme/comportement désalignées). CDC-2 a seulement ajouté mock \`searchRag\`; échecs non causés par CDC-2 mais préexistants/desync.
- **Condition de résolution :** aligner tests ou code sur un contrat confirmé, puis revalider 15/15.`;
  if (d.includes(old)) {
    const neu = `### \`D-COMPILE-TEST-DESYNC\` - Tests compile/route.test.ts désalignés du code (Basse)

- **Statut :** Résolu (2026-12-16)
- **Cause (2026-12-15, CDC-2) :** \`src/app/api/pcb/requirements/compile/route.test.ts\` échoue 5/15 (attend "CONTRAINTES D'EXCLUSION FORMELLES" vs prompt actuel "INTERDICTIONS ABSOLUES...", attend cache key \`pcb:compile:v5:\` vs \`v7\`, et 3 assertions de forme/comportement désalignées). CDC-2 a seulement ajouté mock \`searchRag\`; échecs non causés par CDC-2 mais préexistants/desync.
- **Résolution (2026-12-16, Option A - aligner tests sur contrat route v7/v8, sans modifier \`route.ts\`) :** F1 prompt \`INTERDICTIONS ABSOLUES\`/assertions actuelles; F2 statut \`proposed\` (contrat v7/v8); F3 interdiction conservée + \`to_verify\` (cache v7 non écrit, v8 delta/init écrit); F4 setCache v8 global/init attendu (gate v7 \`!needsReview\` conservé); F5 cache key \`v7\`. Test ciblé: 15/15 PASS. Non-régression PCB+API: 77 files / 757 tests PASS. Typecheck EXIT 0.
- **Preuves:** \`docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-DIAG/RAPPORT.md\`, \`docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-FIX/RAPPORT.md\`.`;
    d = d.replace(old, neu);
    fs.writeFileSync(p, d, 'utf8');
    console.log('DETTES_OK');
  } else if (d.includes('D-COMPILE-TEST-DESYNC') && d.includes('Résolu (2026-12-16)')) {
    console.log('DETTES_ALREADY');
  } else {
    console.log('DETTES_NO_MATCH');
  }
}

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  if (d.includes('COMPILE-TEST-DESYNC-FIX')) { console.log('ETAT_ALREADY'); process.exit(0); }
  const marker = '**MGF-J1-CLEARANCE-FIX (2026-12-16, clos) :**';
  const idx = d.indexOf(marker);
  if (idx < 0) { console.log('ETAT_NO_MATCH'); process.exit(0); }
  const end = d.indexOf('\n', idx);
  const insert = "\n\n**COMPILE-TEST-DESYNC-FIX (2026-12-16, clos) :** 5 tests stale `compile/route.test.ts` alignés sur contrat route v7/v8 (Option A, `route.ts` inchangé). F1 prompt `INTERDICTIONS ABSOLUES`, F2 statut `proposed`, F3 interdiction conservée+`to_verify`, F4 cache v8 delta/init attendu (v7 gate `!needsReview`), F5 cache key `v7`. Ciblé 15/15 PASS; non-régression PCB+API 77 files / 757 tests PASS; typecheck EXIT 0. `D-COMPILE-TEST-DESYNC` close.";
  d = d.slice(0, end) + insert + d.slice(end);
  fs.writeFileSync(p,d,'utf8');
  console.log('ETAT_OK');
}
