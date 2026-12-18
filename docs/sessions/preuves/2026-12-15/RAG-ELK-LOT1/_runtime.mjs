import fs from 'node:fs';
import { collectDatasheetsLocal } from '../../../../../src/lib/rag/electrical-knowledge.ts';
const manifest = await collectDatasheetsLocal(['U1','C1','C2','D1','LDO'], { projectId: 'cmxcgfelq00002ofc4sty18if', now: () => new Date('2026-12-16T00:00:00.000Z') });
fs.mkdirSync('docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1', { recursive: true });
fs.writeFileSync('docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json', JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({refs:manifest.refs, entries:manifest.entries.map(e=>({ref:e.ref,source:e.source,hash:e.hash,matchedBy:e.matchedBy,path:e.path})), unknowns:manifest.unknowns}, null, 2));
