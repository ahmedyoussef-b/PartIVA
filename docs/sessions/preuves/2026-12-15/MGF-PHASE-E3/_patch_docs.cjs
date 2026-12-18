const fs=require('fs');
function patchRoadmap(){
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  const old='| **E.3 �?" R��gles de qualitǸ**';
  const idx=d.indexOf(old);
  if(idx<0) { console.log('ROADMAP_NO'); return; }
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
    const marker='## CDC Intelligence Engine';
    const m=d.indexOf(marker);
    if(m>0) d=d.slice(0,m)+section+d.slice(m); else d+=section;
  }
  fs.writeFileSync(p,d,'utf8');
  console.log('ROADMAP_OK');
}
function patchEtat(){
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  const needle='**Prochaine étape MGF:** Phase E.3 (règles de qualité) après arbitrage; validation UI C3 manuelle reste ouverte.';
  const add = "\n**MGF-E3-a (2026-12-16, clos code+tests+preuve script) :** 6 domaines qualité (`src/lib/pcb/quality-rules.ts`, 15 tests) intégrés à `place-component` (`qualityRules` additif). Preuve script direct (design chargé, `cmxcgfelq00002ofc4sty18if`): HPWL 243.05mm OK, cache/feedback OK, regroupement/thermique/fiduciaux needs_review (données absentes). `D-MGF-DECOUPLING-DISTANCE` non couverte. Dettes: `D-MGF-E3-RULES-NON-PROUVE`, `D-MGF-E3-RULES-FILE-ONLY`, `D-MGF-E3-NOMMAGE-COLLISION-NET`. **Prochaine étape MGF:** backlog axes 6-10 v8.40 (ragHits persistés, Valider emplacement, itération 0, badge dégradé, proxy congestion) — lot séparé; validation UI C3 manuelle reste ouverte.";
  if(d.includes('MGF-E3-a (2026-12-16')) { console.log('ETAT_ALREADY'); return; }
  if(d.includes(needle)) d=d.replace(needle, needle+add);
  else {
    const idx=d.indexOf('D-MGF-DECOUPLING-DISTANCE');
    if(idx<0) throw new Error('etat anchor not found');
    const lineEnd=d.indexOf('\n', idx);
    d=d.slice(0,lineEnd)+add+d.slice(lineEnd);
  }
  fs.writeFileSync(p,d,'utf8');
  console.log('ETAT_OK');
}
patchRoadmap();
patchEtat();
