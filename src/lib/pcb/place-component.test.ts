import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { buildPlacementState } from './placement-state';
import { evaluateCandidate } from './design-rules';
import { buildPlacementVerdict } from './placement-judge';
import { pinOffset, rotateOffset } from './pin-offsets';
import { resolveFootprintSize } from './footprint-size-resolver';
import { boxesOverlap, PLACEMENT_CLEARANCE_MM } from './placement-verify';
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

/** Écart réel C2.1 ↔ U1.8 via la table d'offsets. */
function decouplingGap(c2x: number, c2y: number, u1x: number, u1y: number): number {
  const up = rotateOffset(pinOffset('Package_DIP:DIP-8_W7.62mm', '8')!, 0);
  const cp = rotateOffset(pinOffset('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', '1')!, 0);
  return Math.hypot(u1x + up.dx - (c2x + cp.dx), u1y + up.dy - (c2y + cp.dy));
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
    expect(next.components.find((c) => c.ref === 'U1')).toMatchObject({
      x: 35, y: 27.5, status: 'fixed', score: 95, rationale: 'IC central',
    });
    expect(next.currentIndex).toBe(1);
    expect(next.components.filter((c) => c.status === 'pending')).toHaveLength(7);
    expect(getNextPending(next)).toBe('C2');
  });

  it("3. 2e clic : C2 (decouplage) fixed, currentIndex=2", async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    s = markFixed(s, 'C2', fallbackPosition(s, 'C2'), 90, 'Decouplage pres de U1', true);
    expect(s.currentIndex).toBe(2);
    expect(s.components.find((c) => c.ref === 'C2')?.status).toBe('fixed');
    expect(getNextPending(s)).toBe('R1');
  });

  it('4. Placer tout : la cible est la liste des pending dans order[]', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    expect(targetsForRequest(s, { all: true })).toEqual(['C2', 'R1', 'R2', 'C1', 'R3', 'D1', 'J1']);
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
    s = markFixed(s, 'C2', fallbackPosition(s, 'C2'), 90, 'Decouplage', true);
    const pending = markPending(s, 'U1');
    expect(pending.currentIndex).toBe(2);
    expect(pending.components.find((c) => c.ref === 'U1')?.status).toBe('pending');
    expect(pending.components.find((c) => c.ref === 'C2')?.status).toBe('fixed');
    const refixed = markFixed(pending, 'U1', { xMm: 30, yMm: 25, rotationDeg: 90 }, 96, 'Meilleur', false);
    expect(refixed.currentIndex).toBe(2);
    expect(refixed.components.find((c) => c.ref === 'C2')).toEqual(s.components.find((c) => c.ref === 'C2'));
    expect(targetsForRequest(refixed, { ref: 'U1' })).toEqual(['U1']);
  });

  it('6. fixed = contraintes ; repli place C2.1 a <= 5 mm de U1.8', async () => {
    const { state } = await freshState();
    let s = markFixed(state, 'U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, 95, 'IC', true);
    expect(placedSoFar(s)).toEqual([{ ref: 'U1', xMm: 35, yMm: 27.5, rotationDeg: 0 }]);
    s = markFixed(s, 'C2', fallbackPosition(s, 'C2'), 70, 'repli', true);
    const c2 = s.components.find((c) => c.ref === 'C2')!;
    expect(decouplingGap(c2.x, c2.y, 35, 27.5)).toBeLessThanOrEqual(5);
  });

  it('10. juge : C2 a 6 mm de U1.8 rejete, repli accepte avec rationale FR', async () => {
    const { state, design } = await freshState();
    const fixedState = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    const fixed = placedSoFar(fixedState);
    const bad = buildPlacementVerdict(
      { ref: 'C2', xMm: 62.31, yMm: 46.19, rotationDeg: 0 },
      fixed, design, fixedState,
    );
    expect(bad.accepted).toBe(false);
    expect(bad.rejectCode).toBe('design_rule_violated');
    const p = fallbackPosition(fixedState, 'C2');
    const good = buildPlacementVerdict({ ref: 'C2', ...p }, fixed, design, fixedState);
    expect(good.accepted).toBe(true);
    expect(good.rationale).toContain('découplage respecté');
  });

  it('9. repli C2 respecte la distance pins meme avec un overlap', async () => {
    const { state, design } = await freshState();
    const footprintsByRef = Object.fromEntries(design.netlist.components.map((c) => [c.ref, c.footprint]));
    let s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    s = markFixed(s, 'R3', { xMm: 53, yMm: 50, rotationDeg: 0 }, 70, 'overlap', true);
    const p = fallbackPosition(s, 'C2', { footprintsByRef });
    expect(p).not.toBeNull();
    expect(decouplingGap(p!.xMm, p!.yMm, 50, 50)).toBeLessThanOrEqual(5);
  });

  it('8. violation decoupling_distance -> repli accepte, sans 2e appel LLM', async () => {
    const { state, design } = await freshState();
    const footprintsByRef = Object.fromEntries(design.netlist.components.map((c) => [c.ref, c.footprint]));
    const fixedState = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 95, 'IC', true);
    const fixed = placedSoFar(fixedState);
    const bad = evaluateCandidate('C2', { xMm: 62.31, yMm: 46.19, rotationDeg: 0 }, fixed, design);
    expect(bad.accepted).toBe(false);
    expect(bad.violations[0]?.code).toContain('decoupling_distance');
    const fallback = fallbackPosition(fixedState, 'C2', { footprintsByRef });
    expect(fallback).not.toBeNull();
    expect(evaluateCandidate('C2', fallback!, fixed, design).accepted).toBe(true);
    expect(decouplingGap(fallback!.xMm, fallback!.yMm, 50, 50)).toBeLessThanOrEqual(5);
  });

  it('11. repli re-optimisation : U1 au coin (8,8) revient au centre, pas (8,8)', async () => {
    const { state } = await freshState();
    const corner = markFixed(state, 'U1', { xMm: 8, yMm: 8, rotationDeg: 0 }, 70, 'ancien repli', false);
    const re = fallbackPosition(corner, 'U1', { reoptimize: true });
    expect(re).not.toBeNull();
    expect(re!.xMm).toBe(35);
    expect(re!.yMm).toBe(27.5);
    const fresh = fallbackPosition(state, 'U1');
    expect(fresh).not.toBeNull();
    expect(fresh!.xMm).toBe(8);
    expect(fresh!.yMm).toBe(8);
  });

  it('12. markFixed arrondit x/y a 2 decimales', async () => {
    const { state } = await freshState();
    const s = markFixed(state, 'U1', { xMm: 14.316999999999999, yMm: 4.1899999999999995, rotationDeg: 0 }, 90, 'r', true);
    const u1 = s.components.find((c) => c.ref === 'U1')!;
    expect(u1.x).toBe(14.32);
    expect(u1.y).toBe(4.19);
    expect(Number.isInteger(u1.x * 100)).toBe(true);
  });

  it('7. synthesizeAdopted : board 70x55, anchors vides (U1 re-optimisable)', async () => {
    const { state, design } = await freshState();
    const adopted = synthesizeAdopted(state, design);
    expect(adopted.board).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(adopted.anchors).toEqual([]);
    expect(adopted.components).toHaveLength(8);
  });
});

describe('V8-MGF-COLLISION-FIX', () => {
  it('T1: C1 fallback ne chevauche pas C2 (cas E5)', async () => {
    const { state, design } = await freshState();
    const footprintsByRef = Object.fromEntries(design.netlist.components.map((c) => [c.ref, c.footprint]));
    let s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 100, 'seed', true);
    s = markFixed(s, 'C2', { xMm: 56.31, yMm: 46.19, rotationDeg: 0 }, 70, 'seed', true);
    const p = fallbackPosition(s, 'C1', { footprintsByRef });
    expect(p).not.toBeNull();
    // ne doit pas retomber sur l'ancien point en collision
    expect(!(Math.abs(p!.xMm - 55.31) < 0.01 && Math.abs(p!.yMm - 46.19) < 0.01)).toBe(true);
    // overlap réel basé sur les tailles de footprint résolues (C_Disc 5.0mm => 7.1x3.0mm réels)
    const c1Size = resolveFootprintSize(footprintsByRef['C1']);
    const c2Size = resolveFootprintSize(footprintsByRef['C2']);
    const overlap = boxesOverlap(
      { xMm: p!.xMm, yMm: p!.yMm, ...c1Size },
      { xMm: 56.31, yMm: 46.19, ...c2Size },
      PLACEMENT_CLEARANCE_MM,
    );
    expect(overlap).toBe(false);
  });

  it('T4: retourne null quand aucun point sur n est libre (placement impossible)', async () => {
    const { state, design } = await freshState();
    const footprintsByRef = Object.fromEntries(design.netlist.components.map((c) => [c.ref, c.footprint]));
    // Plateau minuscule + gros composants fixes => pas de place
    let s = {
      ...state,
      board: { originX: 0, originY: 0, widthMm: 10, heightMm: 10 },
    };
    s = markFixed(s, 'U1', { xMm: 5, yMm: 5, rotationDeg: 0 }, 100, 'seed', true);
    // Remplir quasi tout le plateau
    const blockers = ['R1','R2','R3','C2','C1','D1'];
    const coords = [[5,2],[5,8],[2,5],[8,5],[2,2],[8,8]];
    blockers.forEach((ref, i) => { s = markFixed(s, ref, { xMm: coords[i][0], yMm: coords[i][1], rotationDeg: 0 }, 70, 'b', true); });
    const p = fallbackPosition(s, 'J1', { footprintsByRef });
    expect(p).toBeNull();
  });
});
