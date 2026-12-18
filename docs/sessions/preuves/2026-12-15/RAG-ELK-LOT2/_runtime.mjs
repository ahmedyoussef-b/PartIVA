import fs from 'node:fs';
import path from 'node:path';
import { buildPinManifest, writePinManifest } from '../../../../../src/lib/rag/electrical-knowledge-extract.ts';

const lot1 = JSON.parse(fs.readFileSync('docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json','utf8'));
const manifest = await buildPinManifest(['U1','C1','C2','D1','LDO'], lot1, { projectId: 'cmxcgfelq00002ofc4sty18if', now: () => new Date('2026-12-16T00:00:00.000Z') });

const outData = 'data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json';
await writePinManifest(outData, manifest);

const proof = 'docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json';
fs.mkdirSync(path.dirname(proof), { recursive: true });
fs.writeFileSync(proof, JSON.stringify(manifest, null, 2));

console.log(JSON.stringify({
  refs: manifest.refs,
  summary: manifest.summary,
  candidates: manifest.candidates.map(c => ({ ref: c.ref, status: c.status, pinCount: c.pins.length, unknowns: c.unknowns, samplePin: c.pins[0] ? { pin_id: c.pins[0].pin_id, name: c.pins[0].pin_name, type: c.pins[0].electrical_type, v: c.pins[0].voltage_limits, i: c.pins[0].current_limits, status: c.pins[0].verification_status } : null, vcc: c.pins.find(p=>p.pin_name==='VCC'||p.pin_name==='VIN') || null }))
}, null, 2));
