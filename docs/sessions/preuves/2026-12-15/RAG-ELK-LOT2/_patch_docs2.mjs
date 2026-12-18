import fs from 'node:fs';

// ROADMAP
{
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('## RAG / Electrical Knowledge — RAG-ELK-LOT2 (2026-12-16)')){
    const section = `\n## RAG / Electrical Knowledge — RAG-ELK-LOT2 (2026-12-16)\n\n- **Extraction structurée déterministe (pas de LLM)** : \`src/lib/rag/electrical-knowledge-extract.ts\` (\`extractPinData\`, \`buildPinManifest\`). Entrée: manifest LOT1 + datasheets locales. Sortie: candidats pin électriques JSON (pin_id, electrical_type, voltage/current limits, source_references, verification_status, notes).\n- **Tests** : \`src/lib/rag/electrical-knowledge-extract.test.ts\` 5/5 PASS (NE555 extraction, AMS1117 extraction, ref sans datasheet => unknown, source_references si valeur non-null, agrégation mixte).\n- **Preuve runtime (\`cmxcgfelq00002ofc4sty18if\`, U1/C1/C2/D1/LDO)** : U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, needs_review, source_references tracées), LDO 3 pins partial (VIN max 18V, Iout max 1A, needs_review), C1/C2/D1 unknown (aucune datasheet locale). Preuve: \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json\` (artefact data gitignored: \`data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json\`).\n- **Dettes** : \`D-RAG-ELK-LOT2-NON-PROUVE\` (Moyenne), \`D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE\` (Basse). \`D-NET-PIN-DATA-ABSENT\` partiellement résolu (reste actif).\n- **Contraintes respectées** : A1/A6 non validés (pas endpoint/table), pas LLM, pas invention (null/needs_review + source_references).\n`;
    const anchor = '## RAG / Electrical Knowledge — RAG-ELK-LOT1 (2026-12-16)';
    // insert after LOT1 section (before CDC-2) by placing before CDC-2 but after LOT1 block
    const cdc2 = '## CDC Intelligence Engine — CDC-2 (2026-12-15)';
    if(d.includes(cdc2)) d=d.replace(cdc2, section + cdc2);
    else d += section;
    fs.writeFileSync(p,d,'utf8');
    console.log('ROADMAP_OK');
  } else console.log('ROADMAP_ALREADY');
}

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('RAG-ELK-LOT2 (2026-12-16')){
    d = d.replace(
      "**Prochaine étape :** RAG-ELK-LOT2 (extraction structurée tensions/courants/types pins depuis datasheets collectées, `RAG_ELECTRICAL_KNOWLEDGE.md`) - séquentiel R2. RAG-ELK-LOT1 clos (collecte locale + manifest). CDC-8 = alias chantier Engineering Knowledge/RAG.",
      "**Prochaine étape :** RAG-ELK-LOT3 (validation/résolution conflits candidats pins, `RAG_ELECTRICAL_KNOWLEDGE.md`) - séquentiel R2. RAG-ELK-LOT1/LOT2 clos. CDC-8 = alias chantier Engineering Knowledge/RAG."
    );
    d = d.replace(
      "**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT2 (extraction structurée pins) puis LOT3/4/5. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7/RAG-ELK-LOT1 clos.)",
      "**Prochaine étape (séquentiel R2) :** RAG-ELK-LOT3 (validation/résolution conflits) puis LOT4/5. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7/RAG-ELK-LOT1/LOT2 clos.)"
    );
    const marker = '**RAG-ELK-LOT1 (2026-12-16, clos) :**';
    const idx = d.indexOf(marker);
    if(idx>=0){
      const end = d.indexOf('\n', idx);
      const insert = "\n\n**RAG-ELK-LOT2 (2026-12-16, clos) :** extraction déterministe (pas LLM) des candidats pin électriques depuis datasheets LOT1 (`src/lib/rag/electrical-knowledge-extract.ts`). Preuve runtime: U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, needs_review, source_references), LDO 3 pins partial (VIN max 18V, Iout max 1A), C1/C2/D1 unknowns. 5/5 tests; 79/767 non-régression; typecheck EXIT 0. `D-NET-PIN-DATA-ABSENT` partiellement résolu (reste actif).";
      d = d.slice(0,end) + insert + d.slice(end);
    }
    fs.writeFileSync(p,d,'utf8');
    console.log('ETAT_OK');
  } else console.log('ETAT_ALREADY');
}
