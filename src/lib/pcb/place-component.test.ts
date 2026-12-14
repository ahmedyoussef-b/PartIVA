import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { buildPlacementState } from './placement-state';
import { evaluateCandidate } from './design-rules';
import { buildPlacementVerdict } from './placement-judge';
import {
  fallbackPosition,
  getNextPending,
  markFixed,
  markPending,
  placedSoFar,
  synthesizeAdopted,
  targetsForRequest,
} from './place-component';

const PROJECT_ID = 'cmxcgfelq00002ofc4sty18if';

async function freshState() {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', `${PROJECT_ID}.json`),
      'utf8',
    ),
  ) as Design1;
  return {
    design,
    state: buildPlacementState(design.netlist, design.placement, {
      originX: 0,
      originY: 0,
      widthMm: 70,
      heightMm: 55,
    }),
  };
}

describe('place-component (Etape C - 1 clic = 1 composant)', () => {
  it('1. le premier composant pending est U1', async () => {
    const { state } = await freshState();
    expect(getNextPending(state)).toBe('U1');
    expect(targetsForRequest(state, {})).toEqual(['U1']);
  });

  it('2. 1er clic : U1 fixed, currentIndex=1, les 7 autres pending', async () => {
    const { state } = await freshState();
    const next = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC central', true);
    const u1 = next.components.find((c) => c.ref === 'U1')!;
    expect(u1).toMatchObject({ x: 35, y: 27.5, status: 'fixed', score: 95, rationale: 'IC central' });
    expect(next.currentIndex).toBe(1);
    expect(next.components.filter((c) => c.status === 'pending')).toHaveLength(7);
    expect(getNextPending(next)).toBe('J1');
  });

  it('3. 2e clic : J1 fixed, currentIndex=2', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    s = markFixed(s, 'J1', { xMm: 2, yMm: 24, rotationDeg: 0 }, 90, 'Connecteur sur le bord', true);
    expect(s.currentIndex).toBe(2);
    expect(s.components.find((c) => c.ref === 'J1')?.status).toBe('fixed');
    expect(getNextPending(s)).toBe('R1');
  });

  it('4. Placer tout : la cible est la liste des pending dans order[]', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    expect(targetsForRequest(s, { all: true })).toEqual(['J1', 'R1', 'R2', 'R3', 'C1', 'C2', 'D1']);
    for (const ref of targetsForRequest(s, { all: true })) {
      s = markFixed(s, ref, { xMm: 10, yMm: 10, rotationDeg: 0 }, 70, 'repli', true);
    }
    expect(s.currentIndex).toBe(8);
    expect(s.components.every((c) => c.status === 'fixed')).toBe(true);
    expect(getNextPending(s)).toBeNull();
  });

  it('5. Re-optimiser U1 : pending puis fixed, sans toucher aux autres ni a currentIndex', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    s = markFixed(s, 'J1', { xMm: 2, yMm: 24, rotationDeg: 0 }, 90, 'Connecteur', true);
    const pending = markPending(s, 'U1');
    expect(pending.currentIndex).toBe(2);
    expect(pending.components.find((c) => c.ref === 'U1')?.status).toBe('pending');
    expect(pending.components.find((c) => c.ref === 'J1')?.status).toBe('fixed');
    const refixed = markFixed(pending, 'U1', { xMm: 30, yMm: 25, rotationDeg: 90 }, 96, 'Meilleur', false);
    expect(refixed.currentIndex).toBe(2);
    expect(refixed.components.find((c) => c.ref === 'J1')).toEqual(s.components.find((c) => c.ref === 'J1'));
    expect(targetsForRequest(refixed, { ref: 'U1' })).toEqual(['U1']);
  });

  it('6. composants fixed = contraintes ; repli place C2 a <= 5 mm de U1', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    expect(placedSoFar(s)).toEqual([{ ref: 'U1', xMm: 35, yMm: 27.5, rotationDeg: 0 }]);
    s = markFixed(s, 'C2', fallbackPosition(s, 'C2'), 70, 'repli', true);
    const c2 = s.components.find((c) => c.ref === 'C2')!;
    expect(Math.abs(c2.x - 35)).toBeLessThanOrEqual(5);
    expect(Math.abs(c2.y - 27.5)).toBeLessThanOrEqual(5);
  });

  it('10. juge deterministe : C2 a 8 mm rejete, repli a 3 mm accepte avec rationale FR', async () => {
    const { state, design } = await freshState();
    const fixedState = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    const fixed = placedSoFar(fixedState);
    const bad = buildPlacementVerdict(
      { ref: 'C2', xMm: 58, yMm: 50, rotationDeg: 0 },
      fixed,
      design,
      fixedState,
    );
    expect(bad.accepted).toBe(false);
    expect(bad.rejectCode).toBe('design_rule_violated');
    const p = fallbackPosition(fixedState, 'C2');
    const good = buildPlacementVerdict({ ref: 'C2', ...p }, fixed, design, fixedState);
    expect(good.accepted).toBe(true);
    expect(good.rationale).toContain('C2');
    expect(good.rationale).toContain('U1');
    expect(good.rationale).toContain('découplage respecté');
  });

  it('9. repli C2 reste <= 5 mm de U1 meme avec un overlap a (u1.x+3, u1.y)', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    s = markFixed(s, 'R3', { xMm: 53, yMm: 50, rotationDeg: 0 }, 70, 'overlap', true);
    const p = fallbackPosition(s, 'C2');
    expect(Math.hypot(p.xMm - 50, p.yMm - 50)).toBeLessThanOrEqual(5);
  });

  it('8. violation C2 > 5 mm -> repli fallbackPosition accepte, sans 2e appel LLM', async () => {
    const { state, design } = await freshState();
    const fixedState = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    const fixed = placedSoFar(fixedState);
    const bad = evaluateCandidate('C2', { xMm: 58, yMm: 50, rotationDeg: 0 }, fixed, design);
    expect(bad.accepted).toBe(false);
    expect(bad.violations[0]?.code).toContain('C2 > 5 mm de U1');
    const fallback = fallbackPosition(fixedState, 'C2');
    const good = evaluateCandidate('C2', fallback, fixed, design);
    expect(good.accepted).toBe(true);
    expect(Math.hypot(fallback.xMm - 50, fallback.yMm - 50)).toBeLessThanOrEqual(5);
  });

  it('7. synthesizeAdopted : board 70x55, anchors vides (U1 re-optimisable)', async () => {
    const { state, design } = await freshState();
    const adopted = synthesizeAdopted(state, design);
    expect(adopted.board).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(adopted.anchors).toEqual([]);
    expect(adopted.components).toHaveLength(8);
  });
});
