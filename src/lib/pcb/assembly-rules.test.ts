import { describe, expect, it } from 'vitest';
import { evaluateAssemblyRules, checkBoardClearance, checkCourtyard, checkOrientation, checkTHT, checkTombstoning, checkViaInPad } from './assembly-rules';
import type { PlacementState } from './placement-state';
import type { Design1 } from './design/types';

function makeState(comps: Array<Partial<PlacementState['components'][number]> & { ref: string }>, board?: Partial<PlacementState['board']>): PlacementState {
  return {
    board: { widthMm: 70, heightMm: 55, originX: 0, originY: 0, ...board },
    order: comps.map((c) => c.ref),
    currentIndex: 0,
    components: comps.map((c) => ({ ref: c.ref, x: c.x ?? 10, y: c.y ?? 10, rotation: c.rotation ?? 0, status: c.status ?? 'fixed', score: c.score ?? null, rationale: c.rationale ?? null })),
  };
}

const design: Design1 = {
  id: 'p', projectId: 'p', projectName: 'p', version: 1, status: 'draft', generatedAt: '', updatedAt: '',
  specSummary: { projectName: 'p', description: '', requirementCount: 0, constraints: [] },
  netlist: {
    components: [
      { ref: 'U1', name: 'U1', footprint: 'Package_DIP:DIP-8_W7.62mm' },
      { ref: 'R1', name: 'R1', footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal' },
      { ref: 'C1', name: 'C1', footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm' },
      { ref: 'J1', name: 'J1', footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' },
      { ref: 'D1', name: 'D1', footprint: 'LED_THT:LED_D5.0mm' },
    ],
    nets: [], connections: [], notes: [],
  },
  placement: {
    board: { widthMm: 70, heightMm: 55, layers: 2, thicknessMm: 1.6 },
    components: [
      { ref: 'U1', name: 'U1', xMm: 35, yMm: 30.5, rotationDeg: 0, side: 'top' },
      { ref: 'R1', name: 'R1', xMm: 37, yMm: 26.23, rotationDeg: 0, side: 'top' },
      { ref: 'C1', name: 'C1', xMm: 43.31, yMm: 28.77, rotationDeg: 0, side: 'top' },
      { ref: 'J1', name: 'J1', xMm: 3, yMm: 39, rotationDeg: 0, side: 'top' },
      { ref: 'D1', name: 'D1', xMm: 38, yMm: 22, rotationDeg: 0, side: 'top' },
    ],
    rules: [],
  },
  drcErc: { checks: [], summary: { pass: 0, fail: 0, warning: 0, todo: 0 } },
  simulations: [],
  ragCitations: [],
};

describe('assembly-rules E.2', () => {
  it('orientation: pass when rotations are 0/90/180/270', () => {
    const state = makeState([{ ref: 'U1', rotation: 0 }, { ref: 'R1', rotation: 90 }, { ref: 'C1', rotation: 180 }]);
    const r = checkOrientation([{ ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 }, { ref: 'R1', xMm: 20, yMm: 10, rotationDeg: 90 }, { ref: 'C1', xMm: 30, yMm: 10, rotationDeg: 180 }]);
    expect(r.ok).toBe(true);
    expect(r.rule).toBe('orientation_coherente');
  });

  it('orientation: fail when rotation is not normalized', () => {
    const r = checkOrientation([{ ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 45 }]);
    expect(r.ok).toBe(false);
    expect(r.message).toContain('U1');
  });

  it('clearance bord: pass when components are inside board with center margin', () => {
    const state = makeState([{ ref: 'U1', x: 35, y: 30 }, { ref: 'R1', x: 20, y: 20 }]);
    const r = checkBoardClearance([
      { ref: 'U1', xMm: 35, yMm: 30, rotationDeg: 0, footprint: 'Package_DIP:DIP-8_W7.62mm' },
      { ref: 'R1', xMm: 20, yMm: 20, rotationDeg: 0, footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal' },
    ], state.board);
    expect(r.ok).toBe(true);
    expect(r.needs_review).toBeFalsy();
  });

  it('clearance bord: fail when component is too close to edge', () => {
    const state = makeState([{ ref: 'J1', x: 0.5, y: 10 }]);
    const r = checkBoardClearance([{ ref: 'J1', xMm: 0.5, yMm: 10, rotationDeg: 0, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }], state.board);
    expect(r.ok).toBe(false);
    expect(r.severity).toBe('error');
  });

  it('clearance bord: J1 x=3.0 fails (3.0 < 3.175mm) then x=3.18 passes (>=3.175mm)', () => {
    const state = makeState([{ ref: 'J1', x: 3.18, y: 39 }]);
    const fail = checkBoardClearance([{ ref: 'J1', xMm: 3.0, yMm: 39, rotationDeg: 0, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }], state.board);
    expect(fail.ok).toBe(false);
    expect(fail.details?.violations?.[0]?.distCenterToEdgeMm).toBe(3);
    const pass = checkBoardClearance([{ ref: 'J1', xMm: 3.18, yMm: 39, rotationDeg: 0, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }], state.board);
    expect(pass.ok).toBe(true);
    expect(pass.needs_review).toBe(false);
  });

  it('courtyard: pass bbox/clearance when no overlap', () => {
    const r = checkCourtyard([{ ref: 'U1', xMm: 35, yMm: 30, rotationDeg: 0, footprint: 'Package_DIP:DIP-8_W7.62mm' }, { ref: 'R1', xMm: 50, yMm: 26, rotationDeg: 0, footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal' }]);
    expect(r.ok).toBe(true);
    expect(r.details?.collisions).toHaveLength(0);
  });

  it('courtyard: fail when centers collide', () => {
    const r = checkCourtyard([{ ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0, footprint: 'Package_DIP:DIP-8_W7.62mm' }, { ref: 'R1', xMm: 10, yMm: 10, rotationDeg: 0, footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal' }]);
    expect(r.ok).toBe(false);
    expect(r.details?.collisions).toHaveLength(1);
  });

  it('T3: courtyard bbox detecte collision C1/C2 a 1.0mm (cas E5)', () => {
    const r = checkCourtyard([
      { ref: 'C2', xMm: 56.31, yMm: 46.19, rotationDeg: 0, footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm' },
      { ref: 'C1', xMm: 55.31, yMm: 46.19, rotationDeg: 0, footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm' },
    ]);
    expect(r.ok).toBe(false);
    expect(r.severity).toBe('error');
    expect(r.details?.collisions).toHaveLength(1);
  });

  it('THT/perpendiculaire: warns needs_review for connector not near edge', () => {
    const state = makeState([{ ref: 'J1', x: 35, y: 27 }]);
    const r = checkTHT([{ ref: 'J1', xMm: 35, yMm: 27, rotationDeg: 0, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }], state.board);
    expect(r.ok).toBe(false);
    expect(r.needs_review).toBe(true);
  });

  it('THT/perpendiculaire: ok/needs_review when connector near edge', () => {
    const state = makeState([{ ref: 'J1', x: 3, y: 39 }]);
    const r = checkTHT([{ ref: 'J1', xMm: 3, yMm: 39, rotationDeg: 0, footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical' }], state.board);
    expect(r.ok).toBe(true);
    expect(r.needs_review).toBe(true);
  });

  it('tombstoning: needs_review when 2-pad passives exist (no pad geometry)', () => {
    const r = checkTombstoning([{ ref: 'R1', xMm: 10, yMm: 10, rotationDeg: 0, footprint: 'Resistor_THT:R_Axial_DIN0207' }]);
    expect(r.ok).toBe(false);
    expect(r.needs_review).toBe(true);
  });

  it('tombstoning: pass when no 2-pad passive detected', () => {
    const r = checkTombstoning([{ ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0, footprint: 'Package_DIP:DIP-8_W7.62mm' }]);
    expect(r.ok).toBe(true);
  });

  it('via-in-pad: needs_review without via/pad data', () => {
    const r = checkViaInPad([], design);
    expect(r.ok).toBe(false);
    expect(r.needs_review).toBe(true);
  });

  it('via-in-pad: needs_review even with no design', () => {
    const r = checkViaInPad([]);
    expect(r.needs_review).toBe(true);
  });

  it('evaluateAssemblyRules: aggregates 6 rules', () => {
    const state = makeState([
      { ref: 'U1', x: 35, y: 30.5, rotation: 0 },
      { ref: 'R1', x: 37, y: 26.23, rotation: 0 },
      { ref: 'C1', x: 43.31, y: 28.77, rotation: 0 },
      { ref: 'J1', x: 3, y: 39, rotation: 0 },
      { ref: 'D1', x: 38, y: 22, rotation: 0 },
    ]);
    const ev = evaluateAssemblyRules(state, design);
    expect(ev.results).toHaveLength(6);
    expect(ev.results.map((r) => r.rule)).toEqual([
      'courtyard_ipc7351_level_b',
      'clearance_bord',
      'orientation_coherente',
      'tht_perpendiculaire_bord',
      'tombstoning_pads_symetriques',
      'via_in_pad_interdit',
    ]);
    expect(ev.unknowns.length).toBeGreaterThan(0);
    expect(typeof ev.globalOk).toBe('boolean');
  });
});
