import fs from 'node:fs';
import { evaluateAssemblyRules, checkBoardClearance } from '../../../../../src/lib/pcb/assembly-rules.ts';

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const state = readJson('data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json');
const design = readJson('data/pcb-designs/cmxcgfelq00002ofc4sty18if.json');

const j1 = state.components.find((c) => c.ref === 'J1');
const comps = [{ ref: 'J1', xMm: j1.x, yMm: j1.y, rotationDeg: j1.rotation, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }];
const clearance = checkBoardClearance(comps, state.board);
const full = evaluateAssemblyRules(state, design);

const out = {
  j1: { x: j1.x, y: j1.y, rotation: j1.rotation, status: j1.status },
  board: state.board,
  checkBoardClearance_J1: clearance,
  fullAssemblyRules: {
    ok: full.ok,
    summary: full.summary,
    ruleCount: full.rules.length,
    clearanceRule: full.rules.find((r) => r.rule === 'clearance_bord'),
  },
  thresholdMm_125mil: 125 * 0.0254,
  centerToEdgeLeftMm: j1.x - state.board.originX,
};
fs.writeFileSync('docs/sessions/preuves/2026-12-15/MGF-J1-CLEARANCE-FIX/runtime.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
