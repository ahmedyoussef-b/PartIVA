import fs from 'node:fs';

// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');

  // Update D-NET-PIN-DATA-ABSENT to partially resolved
  const old = `### \`D-NET-PIN-DATA-ABSENT\` — Pin Intelligence : données électriques indisponibles (Haute)

- **Statut :** Active
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause :** LOT 1/E.3-k exige \`electrical_type\`, \`voltage_limits\`, \`current_limits\`, \`functions\`, \`source_references\` sur U1 (≥ 3 pins) et C1, avec source datasheet/RAG, tout en interdisant les valeurs par défaut arbitraires. Preuve inventaire : \`pcb_pins\` = **0 ligne** pour le projet (et colonnes \`id, componentId, number, name, type, createdAt, syncedAt\` — **aucune coordonnée ni limite électrique**) ; **0 bibliothèque \`.pretty\`** installée ; \`pin-offsets.ts\` ne contient que des offsets géométriques statiques.
- **Condition de resolution :** fournir une source réelle (datasheet injectée dans le RAG, \`ComponentCatalog\` enrichi ou table \`pcb_pins\` alimentée) ou accepter explicitement le statut \`UNKNOWN\` pour ces champs.`;
  if (d.includes(old)) {
    const neu = `### \`D-NET-PIN-DATA-ABSENT\` — Pin Intelligence : données électriques indisponibles (Haute)

- **Statut :** Partiellement résolu (2026-12-16, RAG-ELK-LOT1/LOT2) — reste Active
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause initiale :** LOT 1/E.3-k exige \`electrical_type\`, \`voltage_limits\`, \`current_limits\`, \`functions\`, \`source_references\` sur U1 (≥ 3 pins) et C1, avec source datasheet/RAG, tout en interdisant les valeurs par défaut arbitraires. Preuve inventaire : \`pcb_pins\` = **0 ligne** pour le projet (et colonnes \`id, componentId, number, name, type, createdAt, syncedAt\` — **aucune coordonnée ni limite électrique**) ; **0 bibliothèque \`.pretty\`** installée ; \`pin-offsets.ts\` ne contient que des offsets géométriques statiques.
- **Avancement LOT1 (2026-12-16, \`a74deb6\`) :** collecte locale datasheets + manifest hash/source. U1->NE555 datasheet, LDO->AMS1117 datasheet. C1/C2/D1 unknowns (pas de datasheet locale).
- **Avancement LOT2 (2026-12-16) :** extraction déterministe (pas de LLM) vers candidats pin électriques JSON (\`src/lib/rag/electrical-knowledge-extract.ts\`). Preuve runtime \`cmxcgfelq00002ofc4sty18if\`: U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, source_references tracées, verification_status needs_review), LDO 3 pins partial (VIN max 18V, Iout max 1A, needs_review), C1/C2/D1 unknown (aucune datasheet locale). Artefacts: \`data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json\` (gitignored) + \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json\`.
- **Reste à faire :** C1/C2/D1 sans datasheet (collecte/téléchargement décidé séparément) ; validation/conflits LOT3 ; intégration pipeline NET/M2 LOT4 ; preuve circuit réel LOT5. Aucune valeur inventée.
- **Condition de resolution :** fournir une source réelle (datasheet injectée dans le RAG, \`ComponentCatalog\` enrichi ou table \`pcb_pins\` alimentée) ou accepter explicitement le statut \`UNKNOWN\` pour ces champs.`;
    d = d.replace(old, neu);
    console.log('PIN_DATA_OK');
  } else {
    console.log('PIN_DATA_NO_MATCH');
  }

  // Add LOT2 dettes
  if (!d.includes('D-RAG-ELK-LOT2-NON-PROUVE')) {
    const anchor = "### `D-RAG-ELK-LOT1-COLLECTE-LOCALE`";
    const idx = d.indexOf(anchor);
    if (idx < 0) throw new Error('anchor not found');
    // find end of that block (next ### or end)
    const next = d.indexOf('\n### `D-RAG-ELK-SPEC-NON-EMIS`', idx);
    const entry = `
### \`D-RAG-ELK-LOT2-NON-PROUVE\` — RAG-ELK-LOT2 extraction pin électrique non prouvée en runtime réel complet (Moyenne)

- **Statut :** Active
- **Cause (2026-12-16, RAG-ELK-LOT2) :** extraction déterministe implémentée + 5 tests PASS + preuve script direct sur \`cmxcgfelq00002ofc4sty18if\` (U1/LDO partial, C1/C2/D1 unknown). Pas de preuve intégrée pipeline NET/M2/UI; valeurs marquées \`needs_review\` (pas verified).
- **Condition de résolution :** intégration LOT4 + validation LOT3 + preuve circuit réel LOT5.

### \`D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE\` — LOT2 extraction limitée (parsing déterministe, pas LLM/OCR) (Basse)

- **Statut :** Active
- **Cause (2026-12-16, arbitrage coordinateur) :** extraction regex/heuristique sur texte datasheet local (bruité PDF). Pas de LLM. Champs non prouvés restent \`null\` + \`needs_review\`.
- **Preuve :** \`src/lib/rag/electrical-knowledge-extract.ts\`, \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json\`.
- **Condition de résolution :** améliorer extraction (parseur structuré/LLM gardé) avec preuves et sans invention, ou accepter limite.
`;
    if (next < 0) throw new Error('next anchor not found');
    d = d.slice(0, next) + entry + d.slice(next);
    console.log('LOT2_DETTES_OK');
  } else {
    console.log('LOT2_DETTES_ALREADY');
  }

  fs.writeFileSync(p, d, 'utf8');
}
