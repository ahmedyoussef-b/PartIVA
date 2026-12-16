import fs from 'node:fs';

// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('D-RAG-ELK-LOT1-NON-PROUVE')){
    const anchor = "### `D-RAG-ELK-SPEC-NON-EMIS`";
    const entry = `### \`D-RAG-ELK-LOT1-NON-PROUVE\` — RAG-ELK-LOT1 (collecte datasheets locale) non prouvé en runtime réel complet (Moyenne)

- **Statut :** Active
- **Cause (2026-12-16, RAG-ELK-LOT1) :** \`collectDatasheetsLocal\` implémenté + 5 tests PASS + preuve script direct sur projet \`cmxcgfelq00002ofc4sty18if\` (manifest U1/C1/C2/D1/LDO: U1->NE555, LDO->AMS1117, C1/C2/D1 unknown). Pas de preuve UI/end-to-end pipeline. Aucune extraction électrique (LOT2).
- **Condition de résolution :** preuve runtime intégrée (LOT2+ ou usage pipeline) + revue des matches sur corpus réel.

### \`D-RAG-ELK-LOT1-COLLECTE-LOCALE\` — RAG-ELK-LOT1 limité à collecte locale (pas de téléchargement réseau) (Basse)

- **Statut :** Active
- **Cause (2026-12-16, arbitrage coordinateur) :** LOT1 collecte locale uniquement (rag_data/fixtures). Pas de téléchargement réseau, pas de licence/provenance web automatique.
- **Preuve :** manifest \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json\` (unknowns explicites C1/C2/D1).
- **Condition de résolution :** lot ultérieur de collecte réseau/ingestion avec provenance/licence/hash (si décidé).

`;
    if(!d.includes(anchor)) throw new Error('anchor not found: '+anchor);
    d=d.replace(anchor, entry + anchor);
    fs.writeFileSync(p,d,'utf8');
    console.log('DETTES_OK');
  } else console.log('DETTES_ALREADY');
}

// ROADMAP
{
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('## RAG / Electrical Knowledge — RAG-ELK-LOT1 (2026-12-16)')){
    const section = `\n## RAG / Electrical Knowledge — RAG-ELK-LOT1 (2026-12-16)\n\n- **Collecte datasheets locale (manifest hash/source)** : \`src/lib/rag/electrical-knowledge.ts\` (\`collectDatasheetsLocal\`, manifest \`ref/source/hash/path/matchedBy/collectedAt\` + \`unknowns\` explicites). Collecte locale uniquement (rag_data), **pas de téléchargement réseau**, pas de table Prisma (A6), pas de nouvel endpoint (A1).\n- **Tests** : \`src/lib/rag/electrical-knowledge.test.ts\` 5/5 PASS (match NE555, unknowns explicites, hash déterministe, manifest vide, ref inconnue).\n- **Preuve runtime (script direct, projet \`cmxcgfelq00002ofc4sty18if\`, refs U1/C1/C2/D1/LDO)** : U1 -> \`spec_ne555-timer-datasheet-ti.cf9axu.md\` (matchedBy ne555, hash sha256 tracé), LDO -> \`spec_ams1117-ldo-regulator-datasheet.cfedwt.md\` (matchedBy ams1117). C1/C2/D1 = unknowns explicites (aucune datasheet locale). Preuve: \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json\`.\n- **Dettes** : \`D-RAG-ELK-LOT1-NON-PROUVE\` (Moyenne), \`D-RAG-ELK-LOT1-COLLECTE-LOCALE\` (Basse). \`D-NET-PIN-DATA-ABSENT\` non close (LOT2 extraction requis).\n- **Nomenclature** : "CDC-8" dans ETAT_COURANT = alias chantier Engineering Knowledge/RAG (pipeline RAG-ELK) ; spec exécutable = \`RAG_ELECTRICAL_KNOWLEDGE.md\`.\n`;
    // insert before "## CDC Intelligence Engine — CDC-2" or at end
    const anchor = '## CDC Intelligence Engine — CDC-2 (2026-12-15)';
    if(d.includes(anchor)) d=d.replace(anchor, section + anchor);
    else d += section;
    fs.writeFileSync(p,d,'utf8');
    console.log('ROADMAP_OK');
  } else console.log('ROADMAP_ALREADY');
}

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('RAG-ELK-LOT1 (2026-12-16')){
    // replace next step lines
    d = d.replace(
      '**Prochaine étape :** RAG-ELK-LOT1 (collecte datasheets/extraction tensions, après validation spec/pont) puis CDC-8 (Engineering Knowledge / RAG, E.1-CDC-g) - séquentiel R2.',
      "**Prochaine étape :** RAG-ELK-LOT2 (extraction structurée tensions/courants/types pins depuis datasheets collectées, `RAG_ELECTRICAL_KNOWLEDGE.md`) - séquentiel R2. RAG-ELK-LOT1 clos (collecte locale + manifest). CDC-8 = alias chantier Engineering Knowledge/RAG."
    );
    d = d.replace(
      '**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT1 (entre CDC-7 et CDC-8, recommandé) ; puis CDC-8 Engineering Knowledge/RAG. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7 clos.)',
      "**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT2 (extraction structurée pins) puis LOT3/4/5. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7/RAG-ELK-LOT1 clos.)"
    );
    // append status line
    const marker = '**COMPILE-TEST-DESYNC-FIX (2026-12-16, clos) :**';
    const idx = d.indexOf(marker);
    if(idx>=0){
      const end = d.indexOf('\n', idx);
      const insert = "\n\n**RAG-ELK-LOT1 (2026-12-16, clos) :** collecte datasheets locale (`src/lib/rag/electrical-knowledge.ts`, manifest hash/source) pour refs U1/C1/C2/D1/LDO. Preuve runtime: U1->NE555 datasheet, LDO->AMS1117 datasheet, C1/C2/D1 unknowns explicites (aucune datasheet locale). 5/5 tests PASS. Pas de téléchargement réseau, pas Prisma (A6), pas endpoint (A1). `D-NET-PIN-DATA-ABSENT` reste ouvert (extraction LOT2).";
      d = d.slice(0,end) + insert + d.slice(end);
    }
    fs.writeFileSync(p,d,'utf8');
    console.log('ETAT_OK');
  } else console.log('ETAT_ALREADY');
}
