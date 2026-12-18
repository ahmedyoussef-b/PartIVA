import fs from 'node:fs';
import { evaluateQualityRules } from '../../../../../src/lib/pcb/quality-rules.ts';

const state = JSON.parse(fs.readFileSync('data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json','utf8'));
let design = null;
try {
  const mod = await import('../../../../../src/lib/pcb/design/design-store.ts');
  if (mod.getDesign) design = await mod.getDesign('cmxcgfelq00002ofc4sty18if');
} catch (e) {
  // design optional
}
const result = evaluateQualityRules(state, design ?? undefined, 'cmxcgfelq00002ofc4sty18if');
console.log(JSON.stringify({ designLoaded: !!design, result }, null, 2));
