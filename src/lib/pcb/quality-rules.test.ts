import { describe, expect, it, beforeEach } from 'vitest';
import { evaluateQualityRules, checkFunctionalGrouping, checkThermalSeparation, checkFiducials, checkHpwl, checkMgfCache, checkFeedbackLoop, computeHpwlMm, mgfCacheKey, clearMgfCache, appendMgfFeedback, readMgfFeedback } from './quality-rules';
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
      { ref: 'U1', name: 'MCU', footprint: 'Package_DIP:DIP-8_W7.62mm', role: 'digital' },
      { ref: 'R1', name: 'R1', footprint: 'Resistor_THT:R_Axial', role: 'analog' },
      { ref: 'U2', name: 'LDO 7805', footprint: 'TO-220', role: 'power' },
      { ref: 'C1', name: 'C1', footprint: 'C_Disc', role: 'analog' },
    ],
    nets: [
      { name: 'VCC', pins: ['U1.8', 'C1.1'] },
      { name: 'GND', pins: ['U1.1', 'C1.2'] },
      { name: 'SIG', pins: ['U1.3', 'R1.1'] },
    ],
    connections: [], notes: [],
  },
  placement: { board: { widthMm: 70, heightMm: 55, layers: 2, thicknessMm: 1.6 }, components: [
    { ref:'U1', name:'U1', xMm:35,yMm:30,rotationDeg:0,side:'top' },
    { ref:'R1', name:'R1', xMm:45,yMm:30,rotationDeg:0,side:'top' },
    { ref:'U2', name:'U2', xMm:10,yMm:10,rotationDeg:0,side:'top' },
    { ref:'C1', name:'C1', xMm:50,yMm:30,rotationDeg:0,side:'top' },
  ], rules: [] },
  drcErc: { checks: [], summary: { pass: 0, fail: 0, warning: 0, todo: 0 } },
  simulations: [], ragCitations: [],
};

describe('MGF-E3-a quality rules', () => {
  beforeEach(() => { clearMgfCache(); });

  it('regroupement fonctionnel: needs_review quand tags insuffisants', () => {
    const r = checkFunctionalGrouping([{ ref:'R1', xMm:10,yMm:10,rotationDeg:0 }], undefined);
    expect(r.rule).toBe('regroupement_fonctionnel');
    expect(r.needs_review).toBe(true);
  });

  it('regroupement fonctionnel: ok quand analogique/numérique séparés', () => {
    const comps = [
      { ref:'U1', xMm:10,yMm:10,rotationDeg:0, name:'MCU digital', role:'digital' },
      { ref:'R1', xMm:50,yMm:40,rotationDeg:0, name:'sensor analog', role:'analog' },
    ];
    const r = checkFunctionalGrouping(comps, undefined);
    expect(r.ok).toBe(true);
    expect(r.needs_review).toBe(false);
  });

  it('séparation thermique: needs_review quand pas de source thermique', () => {
    const r = checkThermalSeparation([{ ref:'R1', xMm:10,yMm:10,rotationDeg:0, name:'R1' }]);
    expect(r.needs_review).toBe(true);
  });

  it('séparation thermique: détecte paire chaude/sensible trop proche', () => {
    const r = checkThermalSeparation([
      { ref:'U2', xMm:10,yMm:10,rotationDeg:0, name:'LDO 7805', footprint:'TO-220', role:'power' },
      { ref:'U1', xMm:12,yMm:12,rotationDeg:0, name:'MCU', footprint:'DIP-8' },
    ]);
    expect(r.ok).toBe(false);
    expect(r.details?.violations).toHaveLength(1);
  });

  it('fiduciaux: needs_review quand aucun fiducial', () => {
    const r = checkFiducials([{ ref:'U1', xMm:10,yMm:10,rotationDeg:0 }], { widthMm:70,heightMm:55,originX:0,originY:0 });
    expect(r.needs_review).toBe(true);
    expect(r.ok).toBe(false);
  });

  it('fiduciaux: ok quand 2 fiduciaux dans plateau', () => {
    const r = checkFiducials([
      { ref:'FID1', xMm:2,yMm:2,rotationDeg:0, name:'Fiducial' },
      { ref:'FID2', xMm:68,yMm:53,rotationDeg:0, name:'Fiducial' },
    ], { widthMm:70,heightMm:55,originX:0,originY:0 });
    expect(r.ok).toBe(true);
  });

  it('HPWL: retourne null sans nets', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }]);
    expect(computeHpwlMm(state, undefined)).toBeNull();
  });

  it('HPWL: calcule Manhattan total sur nets', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }, { ref:'C1', x:20, y:15 }, { ref:'R1', x:30, y:10 }]);
    const hpwl = computeHpwlMm(state, design);
    // VCC U1(10,10)-C1(20,15)=15, GND 15, SIG U1(10,10)-R1(30,10)=20 => 50
    expect(hpwl).toBe(50);
  });

  it('HPWL rule: ok sous seuil', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }, { ref:'C1', x:20, y:15 }, { ref:'R1', x:30, y:10 }]);
    const r = checkHpwl(state, design);
    expect(r.ok).toBe(true);
    expect(r.details?.hpwlMm).toBe(50);
  });

  it('cache MGF: miss puis hit sur même état', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }]);
    const k = mgfCacheKey(state, design);
    const first = checkMgfCache(state, design);
    expect(first.hit).toBe(false);
    // simulate set
    const ev = evaluateQualityRules(state, design, 'p');
    const second = checkMgfCache(state, design);
    expect(second.hit).toBe(true);
    expect(second.key).toBe(k);
    expect(ev.metrics?.cache?.key).toBe(k);
  });

  it('feedback loop: append/read file-only', () => {
    const projectId = `test-mgf-e3-${Date.now()}`;
    const p = appendMgfFeedback({ at: new Date().toISOString(), projectId, rule: 'hpwl', verdict: 'warn', note: 'test' }, projectId);
    const entries = readMgfFeedback(projectId, 10);
    expect(p).toContain('mgf-feedback.jsonl');
    expect(entries.length).toBe(1);
    expect(entries[0].rule).toBe('hpwl');
  });

  it('feedback rule: ok et compte entrées', () => {
    const r = checkFeedbackLoop('project-does-not-exist');
    expect(r.ok).toBe(true);
    expect(r.details?.entriesCount).toBe(0);
  });

  it('HPWL rule: needs_review quand nets absents', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }]);
    const r = checkHpwl(state, undefined);
    expect(r.ok).toBe(false);
    expect(r.needs_review).toBe(true);
  });

  it('cache: clearMgfCache force un miss', () => {
    const state = makeState([{ ref:'U1', x:10, y:10 }]);
    evaluateQualityRules(state, design, 'p');
    expect(checkMgfCache(state, design).hit).toBe(true);
    clearMgfCache();
    expect(checkMgfCache(state, design).hit).toBe(false);
  });

  it('evaluateQualityRules: agrège 6 règles + métriques', () => {
    const state = makeState([{ ref:'U1', x:35, y:30.5 }, { ref:'R1', x:37, y:26.23 }, { ref:'C1', x:43.31, y:28.77 }]);
    const ev = evaluateQualityRules(state, design, 'cmxcgfelq00002ofc4sty18if');
    expect(ev.results).toHaveLength(6);
    expect(ev.results.map(r=>r.rule)).toEqual([
      'regroupement_fonctionnel',
      'separation_thermique',
      'fiduciaux_globaux_locaux',
      'routabilite_hpwl_affinee',
      'cache_mgf',
      'feedback_loop',
    ]);
    expect(typeof ev.globalOk).toBe('boolean');
    expect(ev.metrics?.cache?.key).toBeTruthy();
  });
});
