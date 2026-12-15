import fs from 'node:fs';
import { evaluateAssemblyRules } from '../../../../../src/lib/pcb/assembly-rules.ts';

const state = JSON.parse(fs.readFileSync('data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json','utf8'));
const result = evaluateAssemblyRules(state, undefined);
console.log(JSON.stringify(result, null, 2));
