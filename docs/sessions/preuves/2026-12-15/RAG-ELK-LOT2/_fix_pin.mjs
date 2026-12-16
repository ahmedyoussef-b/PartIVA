import fs from 'node:fs';
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
const start = d.indexOf('### `D-NET-PIN-DATA-ABSENT`');
const end = d.indexOf('### `D-NET-RAG-DUP`');
if(start<0||end<0){ console.log('NOT_FOUND',start,end); process.exit(1); }
const neu = `### \`D-NET-PIN-DATA-ABSENT\` — Pin Intelligence : données électriques indisponibles (Haute)

- **Statut :** Partiellement résolu (2026-12-16, RAG-ELK-LOT1/LOT2) — reste Active
- **Annotation post-clôture (2026-12-15) :** Chantier NET clos — dette active post-clôture.
- **Cause initiale :** LOT 1/E.3-k exige \`electrical_type\`, \`voltage_limits\`, \`current_limits\`, \`functions\`, \`source_references\` sur U1 (>= 3 pins) et C1, avec source datasheet/RAG, tout en interdisant les valeurs par défaut arbitraires. Preuve inventaire : \`pcb_pins\` = **0 ligne** pour le projet (et colonnes \`id, componentId, number, name, type, createdAt, syncedAt\` — **aucune coordonnée ni limite électrique**) ; **0 bibliothèque \`.pretty\`** installée ; \`pin-offsets.ts\` ne contient que des offsets géométriques statiques.
- **Avancement LOT1 (2026-12-16, \`a74deb6\`) :** collecte locale datasheets + manifest hash/source. U1->NE555 datasheet, LDO->AMS1117 datasheet. C1/C2/D1 unknowns (pas de datasheet locale).
- **Avancement LOT2 (2026-12-16) :** extraction déterministe (pas de LLM) vers candidats pin électriques JSON (\`src/lib/rag/electrical-knowledge-extract.ts\`). Preuve runtime \`cmxcgfelq00002ofc4sty18if\`: U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, source_references tracées, verification_status needs_review), LDO 3 pins partial (VIN max 18V, Iout max 1A, needs_review), C1/C2/D1 unknown (aucune datasheet locale). Artefacts: \`data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json\` (gitignored) + \`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json\`.
- **Reste à faire :** C1/C2/D1 sans datasheet (collecte/téléchargement décidé séparément) ; validation/conflits LOT3 ; intégration pipeline NET/M2 LOT4 ; preuve circuit réel LOT5. Aucune valeur inventée.
- **Condition de resolution :** fournir une source réelle (datasheet injectée dans le RAG, \`ComponentCatalog\` enrichi ou table \`pcb_pins\` alimentée) ou accepter explicitement le statut \`UNKNOWN\` pour ces champs.

`;
d = d.slice(0,start) + neu + d.slice(end);
fs.writeFileSync(p,d,'utf8');
console.log('OK');
