import fs from 'node:fs';
import path from 'node:path';
import { buildValidationResult } from '../../../../../src/lib/rag/electrical-knowledge-validate.ts';

const lot2 = JSON.parse(fs.readFileSync('data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json','utf8'));
const pins = (lot2.candidates ?? []).flatMap((c) => c.pins ?? []);
const result = buildValidationResult(pins, { projectId: 'cmxcgfelq00002ofc4sty18if', now: () => new Date('2026-12-16T00:00:00.000Z') });

// preserve unknown candidates (no pins) as unknowns
const unknownCandidates = (lot2.candidates ?? []).filter((c) => (c.pins ?? []).length === 0).map((c) => ({ ref: c.ref, status: c.status, unknowns: c.unknowns }));
const out = { ...result, unknownCandidates };

const proof = 'docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json';
fs.mkdirSync(path.dirname(proof), { recursive: true });
fs.writeFileSync(proof, JSON.stringify(out, null, 2));

const dataOut = 'data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins-validated.json';
fs.mkdirSync(path.dirname(dataOut), { recursive: true });
fs.writeFileSync(dataOut, JSON.stringify(out, null, 2));

console.log(JSON.stringify({
  summary: result.summary,
  report: result.report,
  unknownCandidates,
  sample: result.pins.filter(p => ['U1.8','U1.3','LDO.3','LDO.2'].includes(p.pin_id)).map(p => ({ pin_id: p.pin_id, electrical_type: p.electrical_type, validation_status: p.validation_status, validation_notes: p.validation_notes }))
}, null, 2));
