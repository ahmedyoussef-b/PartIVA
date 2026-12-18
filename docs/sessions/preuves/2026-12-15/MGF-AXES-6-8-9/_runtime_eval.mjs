import fs from 'node:fs';
import { getPlacementState, buildPlacementState, refreshPlacementState } from '../../../../../src/lib/pcb/placement-state.ts';

const projectId = 'cmxcgfelq00002ofc4sty18if';
const before = JSON.parse(fs.readFileSync('data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json','utf8'));
const state = await getPlacementState(projectId);
// simulate what initPlacementState/refresh would do for iteration0 backfill
let design = null;
try {
  const mod = await import('../../../../../src/lib/pcb/design/design-store.ts');
  if (mod.getDesign) design = await mod.getDesign(projectId);
} catch {}
let refreshed = state;
if (design && state) {
  const { resolveMfgBoard } = await import('../../../../../src/lib/pcb/mgf-board.ts');
  const board = await resolveMfgBoard(projectId);
  const fresh = buildPlacementState(design.netlist, design.placement, board);
  refreshed = refreshPlacementState(state, fresh);
}
console.log(JSON.stringify({
  beforeHasIteration0: !!before.iteration0,
  beforeHasRagHitsCount: Object.prototype.hasOwnProperty.call(before,'ragHitsCount'),
  loadedHasIteration0: !!state?.iteration0,
  loadedHasRagHitsCount: Object.prototype.hasOwnProperty.call(state ?? {},'ragHitsCount'),
  refreshedHasIteration0: !!refreshed?.iteration0,
  refreshedIteration0: refreshed?.iteration0 ? { at: refreshed.iteration0.at, source: refreshed.iteration0.source, count: refreshed.iteration0.components.length, first: refreshed.iteration0.components[0] } : null,
  refreshedRagHitsCount: refreshed?.ragHitsCount ?? null,
  designLoaded: !!design,
}, null, 2));
