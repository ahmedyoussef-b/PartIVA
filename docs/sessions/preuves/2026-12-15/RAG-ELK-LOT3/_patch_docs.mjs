import fs from 'node:fs';

// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('D-RAG-ELK-LOT3-NON-PROUVE')){
    const anchor = "### `D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE`";
    const idx = d.indexOf(anchor);
    if(idx<0) throw new Error('anchor not found');
    // insert after this block (before next ###)
    const next = d.indexOf('\n### `D-RAG-ELK-SPEC-NON-EMIS`', idx);
    if(next<0) throw new Error('next not found');
    const entry = `
### \`D-RAG-ELK-LOT3-NON-PROUVE\` — RAG-ELK-LOT3 validation non prouvée en runtime réel complet (Moyenne)

- **Statut :** Active
- **Cause (2026-12-16, RAG-ELK-LOT3) :** validation déterministe R1-R4 implémentée + 6 tests PASS + preuve script direct sur \`cmxcgfelq00002ofc4sty18if\` (11 pins needs_review hérités LOT2, 0 conflit, C1/C2/D1 unknown candidates). Pas de preuve UI/end-to-end pipeline.
- **Preuve :** \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json\`.
- **Condition de résolution :** intégration LOT4 + preuve circuit réel LOT5.

### \`D-RAG-ELK-LOT3-CONFLITS-NON-TESTES\` — R4 conflits multi-sources non observé en runtime réel (Basse)

- **Statut :** Active
- **Cause (2026-12-16, RAG-ELK-LOT3) :** cas actuel = 1 source locale par ref (U1 NE555, LDO AMS1117) => rapport \`no_conflicts=true\`. R4 testé en fixture (2 sources, valeurs différentes, keep-both+needs_review) mais pas observé sur données réelles multi-sources.
- **Condition de résolution :** preuve runtime avec >=2 sources contradictoires pour un même pin.
`;
    d = d.slice(0,next) + entry + d.slice(next);
    fs.writeFileSync(p,d,'utf8');
    console.log('DETTES_OK');
  } else console.log('DETTES_ALREADY');
}

// ROADMAP
{
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('## RAG / Electrical Knowledge — RAG-ELK-LOT3 (2026-12-16)')){
    const section = `\n## RAG / Electrical Knowledge — RAG-ELK-LOT3 (2026-12-16)\n\n- **Validation/résolution conflits (déterministe, pas LLM)** : \`src/lib/rag/electrical-knowledge-validate.ts\` (\`validatePinData\`, \`detectConflicts\`, \`buildValidationResult\`). Règles R1 structure, R2 min<=max, R3 source obligatoire si valeur non-null, R4 conflit multi-sources => conserver les deux + needs_review.\n- **Tests** : \`src/lib/rag/electrical-knowledge-validate.test.ts\` 6/6 PASS (R1-R4 + sans conflit + unknown).\n- **Preuve runtime (\`cmxcgfelq00002ofc4sty18if\`)** : 11 pins validés, \`needs_review=11\`, \`validated=0\`, \`unknown=0\`, \`conflicts=0\`, \`no_conflicts=true\`, rules_applied R1-R4. C1/C2/D1 conservés comme unknown candidates (pas de pins). Preuve: \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json\` (artefact gitignored \`data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins-validated.json\`).\n- **Dettes** : \`D-RAG-ELK-LOT3-NON-PROUVE\` (Moyenne), \`D-RAG-ELK-LOT3-CONFLITS-NON-TESTES\` (Basse). \`D-NET-PIN-DATA-ABSENT\` reste partiellement résolu/active.\n- **Périmètre respecté** : pas intégration NET/M2 (LOT4), pas endpoint/table (A1/A6), pas LLM.\n`;
    const anchor = '## CDC Intelligence Engine — CDC-2 (2026-12-15)';
    if(d.includes(anchor)) d=d.replace(anchor, section + anchor); else d += section;
    fs.writeFileSync(p,d,'utf8');
    console.log('ROADMAP_OK');
  } else console.log('ROADMAP_ALREADY');
}

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('RAG-ELK-LOT3 (2026-12-16')){
    d = d.replace(
      "**Prochaine étape :** RAG-ELK-LOT3 (validation/résolution conflits candidats pins, `RAG_ELECTRICAL_KNOWLEDGE.md`) - séquentiel R2. RAG-ELK-LOT1/LOT2 clos. CDC-8 = alias chantier Engineering Knowledge/RAG.",
      "**Prochaine étape :** RAG-ELK-LOT4 (enrichissement pin / intégration pipeline NET/M2, `RAG_ELECTRICAL_KNOWLEDGE.md`) - séquentiel R2. RAG-ELK-LOT1/LOT2/LOT3 clos. CDC-8 = alias chantier Engineering Knowledge/RAG."
    );
    d = d.replace(
      "**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT3 (validation/résolution conflits) puis LOT4/5. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7/RAG-ELK-LOT1/LOT2 clos.)",
      "**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT4 (enrichissement pin / intégration NET/M2) puis LOT5. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7/RAG-ELK-LOT1/LOT2/LOT3 clos.)"
    );
    const marker = '**RAG-ELK-LOT2 (2026-12-16, clos) :**';
    const idx = d.indexOf(marker);
    if(idx>=0){
      const end = d.indexOf('\n', idx);
      const insert = "\n\n**RAG-ELK-LOT3 (2026-12-16, clos) :** validation/résolution conflits déterministe R1-R4 (`src/lib/rag/electrical-knowledge-validate.ts`). Preuve runtime: 11 pins needs_review, 0 validated, 0 unknown pins, 0 conflits, no_conflicts=true; C1/C2/D1 unknown candidates. 6/6 tests; 80/773 non-régression; typecheck EXIT 0. Pas intégration NET/M2 (LOT4).";
      d = d.slice(0,end) + insert + d.slice(end);
    }
    fs.writeFileSync(p,d,'utf8');
    console.log('ETAT_OK');
  } else console.log('ETAT_ALREADY');
}
